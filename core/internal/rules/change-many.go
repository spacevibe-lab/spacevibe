package rules

import (
	"context"
	"path/filepath"
	"slices"
	"strconv"

	"winch.spacevibe.dev/core/internal/coreerr"
	"winch.spacevibe.dev/core/internal/mutate"
	"winch.spacevibe.dev/core/internal/ojson"
)

// rules.changeMany (BL-RULES-7): the picked rules of several settings files moved to one verdict, or removed, as one
// journal entry, so one Undo restores every file. changeVerdicts and removeMany do the same for one file.

// ChangeManyParams is the params of rules.changeMany. To is null to remove the rules.
type ChangeManyParams struct {
	To    *Verdict    `json:"to"`
	Files []FileMoves `json:"files"`
}

// FileMoves are the picked rules of one settings file, each under the verdict the caller saw it.
type FileMoves struct {
	Scope ScopeKind  `json:"scope"`
	Dir   *string    `json:"dir"`
	Rules []RuleMove `json:"rules"`
}

// ChangeMany is rules.changeMany. It refuses (400) an empty list, a bad verdict or a rule that is under To already, and
// (409) when any rule is no longer under its verdict. All or nothing: a file that refuses puts back the ones before it.
func (s *Service) ChangeMany(ctx context.Context, p ChangeManyParams) (mutate.EntryResult, error) {
	if err := ctx.Err(); err != nil {
		return mutate.EntryResult{}, err
	}
	if len(p.Files) == 0 {
		return mutate.EntryResult{}, coreerr.New(noRulesPickedMessage)
	}
	if p.To != nil {
		if err := verdictOf(*p.To, "to verdict"); err != nil {
			return mutate.EntryResult{}, err
		}
	}
	scopes := make([]Scope, len(p.Files))
	for i, f := range p.Files {
		scope, err := scopeOf(f.Scope, f.Dir)
		if err != nil {
			return mutate.EntryResult{}, err
		}
		scopes[i] = scope
		if len(f.Rules) == 0 {
			return mutate.EntryResult{}, coreerr.New(noRulesPickedMessage)
		}
		for _, m := range f.Rules {
			if err := verdictOf(m.From, "from verdict"); err != nil {
				return mutate.EntryResult{}, err
			}
			if p.To != nil && m.From == *p.To {
				return mutate.EntryResult{}, coreerr.New(alreadyThatVerdictText)
			}
		}
	}
	store, err := s.store(ctx)
	if err != nil {
		return mutate.EntryResult{}, err
	}

	count := 0
	var files []fileEdit
	label := func() string {
		noun := " rules"
		if count == 1 {
			noun = " rule"
		}
		where := " (" + files[0].scope.journalLabel() + ")"
		if len(files) > 1 {
			where = " in " + strconv.Itoa(len(files)) + " files"
		}
		if p.To == nil {
			return "Removed " + strconv.Itoa(count) + noun + where
		}
		return "Changed " + strconv.Itoa(count) + noun + " to " + string(*p.To) + where
	}
	var entry mutate.Entry
	err = mutate.WithLockContext(ctx, s.roots, func(tx *mutate.Tx) error {
		if err := ctx.Err(); err != nil {
			return err
		}
		if err := tx.PrepareMutation(); err != nil {
			return err
		}
		many := len(p.Files) > 1 || len(p.Files[0].Rules) > 1
		for i, f := range p.Files {
			if files, err = store.withMoves(files, scopes[i], f.Rules); err != nil {
				return about(scopes[i], many, s.scrubbed(store, scopes[i], err))
			}
		}
		tx.Name(label)
		var ops []mutate.Op
		for _, f := range files {
			op, err := f.move(tx, p.To, many, &count)
			if err == nil && op == nil {
				err = coreerr.NewStatus(nothingToChangeMessage, coreerr.StatusConflict)
			}
			if err != nil {
				return tx.AfterRollback(ops, about(f.scope, many, s.scrubbed(store, f.scope, err)))
			}
			ops = append(ops, *op)
		}
		recorded, err := tx.RecordMutation(label(), ops)
		entry = recorded
		return err
	})
	return resultOf(entry), err
}

// fileEdit is one settings file with every rule picked from it.
type fileEdit struct {
	scope      Scope
	file, real string
	moves      []RuleMove
}

// withMoves adds the picked rules of a scope. Two scopes can be one file, through a link or a project found under two
// paths; it is edited once, or the second edit would miss the rule the first one moved.
func (s *Store) withMoves(files []fileEdit, scope Scope, moves []RuleMove) ([]fileEdit, error) {
	file, err := s.File(scope)
	if err != nil {
		return nil, err
	}
	if err := requireInsideProject(file, scope); err != nil {
		return nil, err
	}
	real := file
	if path, err := filepath.EvalSymlinks(file); err == nil {
		real = path
	}
	if i := slices.IndexFunc(files, func(f fileEdit) bool { return f.real == real }); i >= 0 {
		files[i].moves = append(slices.Clone(files[i].moves), moves...)
		return files, nil
	}
	return append(files, fileEdit{scope, file, real, moves}), nil
}

// about says which file a refusal of a batch is about: with several rules picked, the bare sentence leaves that open.
func about(scope Scope, many bool, err error) error {
	e, ok := coreerr.As(err)
	if !ok || !many {
		return err
	}
	where := "In the global file"
	if scope.Kind != KindGlobal {
		where = "In " + filepath.Base(scope.Dir) + " (" + string(scope.Kind) + ")"
	}
	return coreerr.NewStatus(where+": "+e.Message, e.Status)
}

// move edits the file for ChangeMany, inside its lock.
func (f fileEdit) move(tx *mutate.Tx, to *Verdict, many bool, count *int) (*mutate.Op, error) {
	return tx.ApplyJSON(f.file, nil, func(doc *ojson.Document) (*ojson.Document, error) {
		var remove, add []VerdictRule
		for _, m := range f.moves {
			raw, err := resolveRule(m.Rule, m.From, doc, f.file)
			if err != nil {
				if e, ok := coreerr.As(err); ok && many {
					return nil, coreerr.NewStatus(MaskRule(m.Rule)+": "+e.Message, e.Status)
				}
				return nil, err
			}
			// Two moves may name one rule, raw and masked.
			if picked := (VerdictRule{m.From, raw}); !slices.Contains(remove, picked) {
				remove = append(remove, picked)
				if to != nil {
					add = append(add, VerdictRule{*to, raw})
				}
			}
		}
		// Before the write, because the note of the change in progress carries the label.
		*count += len(remove)
		return editRules(doc, f.file, remove, add)
	})
}
