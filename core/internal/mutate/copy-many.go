package mutate

import (
	"context"
	"slices"

	"winch.spacevibe.dev/core/internal/coreerr"
	"winch.spacevibe.dev/core/internal/inventory"
	"winch.spacevibe.dev/core/internal/ojson"
	"winch.spacevibe.dev/core/internal/roots"
	"winch.spacevibe.dev/core/internal/usage"
)

// Batch copy (BL-SKILLS-14): the picked Skills, Subagents and Hooks, mixed, copied into one CLI in one journal entry, so
// one Undo takes all of it back. Each is checked as its single copy is (copyTo, copyToOther) before the first write; the
// call is all or nothing.

// CopyMany copies every member in ids into the CLI (Go API of loadout.copyMany).
func CopyMany(r roots.Roots, ids []string, to string) (CopyToResult, error) {
	return copyMany(context.Background(), r, ids, to)
}

func copyMany(ctx context.Context, r roots.Roots, ids []string, to string) (CopyToResult, error) {
	return lockedContext(ctx, r, func(tx *Tx) (CopyToResult, error) { return tx.copyMany(ids, to) })
}

func (tx *Tx) copyMany(ids []string, to string) (CopyToResult, error) {
	if err := tx.PrepareMutation(); err != nil {
		return CopyToResult{}, err
	}
	if err := need(len(ids) > 0, "Pick at least one item to copy."); err != nil {
		return CopyToResult{}, err
	}
	targets, err := writableCLIs([]string{to})
	if err != nil {
		return CopyToResult{}, err
	}
	target := targets[0]
	m := inventory.ReadMembers(tx.r)
	var items []inventory.Item
	var hooks []inventory.Hook
	var plans []createPlan
	var also []string
	for _, id := range slices.Compact(slices.Sorted(slices.Values(ids))) {
		if i := slices.IndexFunc(m.Hooks, func(hook inventory.Hook) bool { return hook.ID == id }); i >= 0 {
			hook := m.Hooks[i]
			if err := requireHookCopy(m.Hooks, hook, target); err != nil {
				return CopyToResult{}, err
			}
			// One hook that two files hold is one hook where it goes.
			if !slices.ContainsFunc(hooks, func(other inventory.Hook) bool {
				return other.Hash == hook.Hash && deref(other.Matcher) == deref(hook.Matcher)
			}) {
				hooks = append(hooks, hook)
			}
			continue
		}
		item, err := findMember(m, id)
		if err != nil {
			return CopyToResult{}, err
		}
		if err := requireCopyable(item); err != nil {
			return CopyToResult{}, err
		}
		name, own, err := tx.copyPlans(m, item, targets)
		if err != nil {
			return CopyToResult{}, err
		}
		// The folder of the target does not show what the picks before this one will put there.
		if slices.ContainsFunc(plans, func(p createPlan) bool { return p.path == own[0].path }) ||
			slices.ContainsFunc(items, func(other inventory.Item) bool { return other.Key() == item.Key() }) {
			return CopyToResult{}, fail("Two of the picked items would both be named "+name+" in "+label(target)+", so nothing was copied.", coreerr.StatusConflict)
		}
		items = append(items, item)
		plans = append(plans, own...)
		for _, reader := range tx.alsoReaders(m, item.Kind, targets) {
			if !slices.Contains(also, reader) {
				also = append(also, reader)
			}
		}
	}

	text := "Copied " + countLabel(items, hooks) + " to " + label(target)
	tx.named(text)
	var ops []Op
	if len(plans) > 0 {
		if ops, err = tx.create(plans); err != nil {
			return CopyToResult{}, err
		}
	}
	added, err := tx.addHooks(hooks, target)
	if err != nil {
		return CopyToResult{}, tx.AfterRollback(ops, err)
	}
	entry, err := tx.RecordMutation(text, append(ops, added...))
	if err != nil {
		return CopyToResult{}, err
	}
	return CopyToResult{Entry: entry.Ref(), AlsoReaders: nonNil(also)}, nil
}

// addHooks adds the hooks to the CLI's hook file in one edit, so their ops share its restore and Undo puts the file back
// byte for byte.
func (tx *Tx) addHooks(hooks []inventory.Hook, cli usage.CLI) ([]Op, error) {
	if len(hooks) == 0 {
		return nil, nil
	}
	file := tx.cliRoots(cli).HookFile
	values := make([]ojson.Value, len(hooks))
	for i, hook := range hooks {
		value, err := hookValue(hook.Command, hook.Timeout)
		if err != nil {
			return nil, err
		}
		values[i] = value
	}
	as := func(edit Op) []Op {
		ops := make([]Op, len(hooks))
		for i, hook := range hooks {
			ops[i] = hookOp("hook-added", file, hook.Event, matcherOf(hook), values[i], edit)
		}
		return ops
	}
	edit, err := tx.applyJSONAs(file, nil, func(doc *ojson.Document) (*ojson.Document, error) {
		for i, hook := range hooks {
			next, err := hookAdding(doc, file, hook.Event, matcherOf(hook), values[i])
			if err != nil {
				return nil, err
			}
			doc = next
		}
		return doc, nil
	}, as)
	if err != nil {
		return nil, err
	}
	return as(*edit), nil
}

// matcherOf is the hook's matcher; an empty one is none.
func matcherOf(hook inventory.Hook) *string {
	if deref(hook.Matcher) == "" {
		return nil
	}
	return hook.Matcher
}
