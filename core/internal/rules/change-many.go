package rules

import (
	"context"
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
	label := func() string {
		noun := " rules"
		if count == 1 {
			noun = " rule"
		}
		where := " (" + scopes[0].journalLabel() + ")"
		if len(scopes) > 1 {
			where = " in " + strconv.Itoa(len(scopes)) + " files"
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
		tx.Name(label)
		var ops []mutate.Op
		for i, f := range p.Files {
			op, err := store.moveRules(tx, scopes[i], p.To, f.Rules, &count)
			if err == nil && op == nil {
				err = coreerr.NewStatus(nothingToChangeMessage, coreerr.StatusConflict)
			}
			if err != nil {
				return tx.AfterRollback(ops, s.scrubbed(store, scopes[i], err))
			}
			ops = append(ops, *op)
		}
		recorded, err := tx.RecordMutation(label(), ops)
		entry = recorded
		return err
	})
	return resultOf(entry), err
}

// moveRules edits one settings file for ChangeMany, inside its lock.
func (s *Store) moveRules(tx *mutate.Tx, scope Scope, to *Verdict, moves []RuleMove, count *int) (*mutate.Op, error) {
	file, err := s.File(scope)
	if err != nil {
		return nil, err
	}
	if err := requireInsideProject(file, scope); err != nil {
		return nil, err
	}
	return tx.ApplyJSON(file, nil, func(doc *ojson.Document) (*ojson.Document, error) {
		var remove, add []VerdictRule
		for _, m := range moves {
			raw, err := resolveRule(m.Rule, m.From, doc, file)
			if err != nil {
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
		return editRules(doc, file, remove, add)
	})
}
