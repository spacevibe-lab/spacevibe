package usage

import (
	"maps"
	"path"
	"slices"
	"sort"

	"winch.spacevibe.dev/core/internal/hashes"
)

// aggregate folds the per-file records into totals, session counts and the log window of each CLI. Files
// are visited in path order, so the float sum of hook durations does not depend on map order.
func aggregate(files map[string]cachedFile, fileCount int) Result {
	type names struct{ sessions, days map[string]struct{} }
	type bucket struct {
		skill, agent map[string]*names
		mcp          map[string]*names
		hook         map[string]HookTotals
		hookDays     map[string]HookDays
		// where is the use of every skill by session, with the folders it was loaded from.
		where map[string]map[string]*SkillUse
	}
	newBucket := func() *bucket {
		return &bucket{skill: map[string]*names{}, agent: map[string]*names{}, mcp: map[string]*names{}, hook: map[string]HookTotals{}, hookDays: map[string]HookDays{}, where: map[string]map[string]*SkillUse{}}
	}
	buckets := map[CLI]*bucket{Claude: newBucket(), Codex: newBucket()}
	sessions := map[CLI]map[string]struct{}{Claude: {}, Codex: {}}
	windows := map[CLI]*LogWindow{Claude: {}, Codex: {}}

	paths := make([]string, 0, len(files))
	for path := range files {
		paths = append(paths, path)
	}
	sort.Strings(paths)
	fold := func(group map[string]*names, rec map[string][]string, session string) {
		for name, days := range rec {
			n := group[name]
			if n == nil {
				n = &names{sessions: map[string]struct{}{}, days: map[string]struct{}{}}
				group[name] = n
			}
			n.sessions[session] = struct{}{}
			for _, d := range days {
				n.days[d] = struct{}{}
			}
		}
	}
	for _, path := range paths {
		file := files[path]
		cli := file.CLI
		if buckets[cli] == nil { // a cache entry of an unknown CLI never gets here: load refuses it
			continue
		}
		sessions[cli][file.Session] = struct{}{}
		window := windows[cli]
		window.Files++
		if file.First != nil && (window.Oldest == nil || *file.First < *window.Oldest) {
			first := *file.First
			window.Oldest = &first
		}
		if mtime := file.mtimeMs(); window.Newest == nil || mtime > *window.Newest {
			window.Newest = &mtime
		}
		b := buckets[cli]
		fold(b.skill, file.Rec.Skill, file.Session)
		foldSkillUse(b.where, file.Rec, file.Session)
		fold(b.agent, file.Rec.Agent, file.Session)
		fold(b.mcp, file.Rec.MCP, file.Session)
		for key, h := range file.Rec.Hook {
			u := b.hook[key]
			u.Runs += h.Runs
			u.Ms += h.Ms
			u.Timed += h.Timed
			u.Errors += h.Errors
			if h.Last != nil && (u.Last == nil || *h.Last > *u.Last) {
				last := *h.Last
				u.Last = &last
			}
			b.hook[key] = u
		}
		for key, days := range file.Rec.HookDays {
			into := b.hookDays[key]
			if into == nil {
				into = HookDays{}
				b.hookDays[key] = into
			}
			for day, d := range days {
				sum := into[day]
				sum.Runs += d.Runs
				sum.Errors += d.Errors
				into[day] = sum
			}
		}
	}

	totals := func(cli CLI) CLITotals {
		out := emptyTotals()
		toUsage := func(source map[string]*names, into map[string]NameUsage) {
			for name, n := range source {
				days := make([]string, 0, len(n.days))
				for d := range n.days {
					days = append(days, d)
				}
				slices.Sort(days)
				u := NameUsage{Sessions: len(n.sessions), Days: days}
				if len(days) > 0 {
					last := days[len(days)-1]
					u.Last = &last
				}
				into[name] = u
			}
		}
		b := buckets[cli]
		toUsage(b.skill, out.Skill)
		out.SkillUse = locatedUse(b.where)
		toUsage(b.agent, out.Agent)
		toUsage(b.mcp, out.MCP)
		for key, h := range b.hook {
			out.Hook[key] = h
		}
		for key, days := range b.hookDays {
			out.HookDays[key] = days
		}
		return out
	}
	return Result{
		Totals:   Totals{Claude: totals(Claude), Codex: totals(Codex)},
		Sessions: Sessions{Claude: len(sessions[Claude]), Codex: len(sessions[Codex])},
		Windows:  Windows{Claude: *windows[Claude], Codex: *windows[Codex]},
		Files:    fileCount,
	}
}

func foldSkillUse(where map[string]map[string]*SkillUse, rec fileRecord, session string) {
	use := func(name string) *SkillUse {
		if where[name] == nil {
			where[name] = map[string]*SkillUse{}
		}
		if where[name][session] == nil {
			where[name][session] = &SkillUse{}
		}
		return where[name][session]
	}
	for name, days := range rec.Skill {
		u := use(name)
		u.Days = append(u.Days, days...)
	}
	for dir := range rec.SkillAt {
		u := use(hashes.Bare(path.Base(dir)))
		u.Dirs = append(u.Dirs, dir)
	}
}

// locatedUse keeps the skills of which at least one use says where it was loaded from.
func locatedUse(where map[string]map[string]*SkillUse) map[string][]SkillUse {
	out := map[string][]SkillUse{}
	for name, sessions := range where {
		located := false
		uses := make([]SkillUse, 0, len(sessions))
		for _, session := range slices.Sorted(maps.Keys(sessions)) {
			u := sessions[session]
			located = located || slices.ContainsFunc(u.Dirs, path.IsAbs)
			slices.Sort(u.Days)
			slices.Sort(u.Dirs)
			u.Days, u.Dirs = slices.Compact(u.Days), slices.Compact(u.Dirs)
			uses = append(uses, *u)
		}
		if located {
			out[name] = uses
		}
	}
	return out
}

// SkillAt is the use of the copy of a skill in one folder, where several copies have the name. here says whether a folder
// in the logs is this copy's, other whether it is another copy's that is known. A session that does not say where it
// loaded the skill from, for one of its uses even, or names a folder that is no known copy (moved or deleted since), counts
// for every copy.
func (t CLITotals) SkillAt(name string, here, other func(dir string) bool) NameUsage {
	uses, located := t.SkillUse[name]
	if !located {
		return t.Skill[name]
	}
	var out NameUsage
	days := map[string]struct{}{}
	for _, u := range uses {
		elsewhere := len(u.Dirs) > 0
		for _, dir := range u.Dirs {
			if !path.IsAbs(dir) || here(dir) || !other(dir) {
				elsewhere = false
			}
		}
		if elsewhere {
			continue
		}
		out.Sessions++
		for _, d := range u.Days {
			days[d] = struct{}{}
		}
	}
	out.Days = slices.Sorted(maps.Keys(days))
	if len(out.Days) > 0 {
		out.Last = &out.Days[len(out.Days)-1]
	}
	return out
}
