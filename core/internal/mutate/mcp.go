package mutate

import (
	"context"
	"path/filepath"
	"slices"
	"strings"
	"sync"

	"winch.spacevibe.dev/core/internal/coreerr"
	"winch.spacevibe.dev/core/internal/hashes"
	"winch.spacevibe.dev/core/internal/inventory"
	"winch.spacevibe.dev/core/internal/mcp"
	"winch.spacevibe.dev/core/internal/ojson"
	"winch.spacevibe.dev/core/internal/roots"
	"winch.spacevibe.dev/core/internal/toml"
	"winch.spacevibe.dev/core/internal/usage"
)

// MCP server writes (PD9, MS1, MS2; docs/internals/mcp.md): ~/.claude.json and Codex's config.toml, never a project's
// .mcp.json. Every write reads the server again under the lock, by its id. An op records what changed but never a
// value of the definition: Undo takes a removed definition from the saved copy of the file.

const (
	opMCP = "mcp-edited"

	mcpAdded   = "added"
	mcpRemoved = "removed"
	mcpOff     = "off" // Claude Code: the server's name was added to a project's disabledMcpServers
	mcpOn      = "on"
	mcpSwitch  = "switch" // Codex: enabled was written
)

const mcpChangedMessage = "This MCP server has already changed. Refresh the list."

// MCPCopyParams is the params of mcp.copy.
type MCPCopyParams struct {
	ID string    `json:"id"`
	To usage.CLI `json:"to"`
}

// MCPRemoveParams is the params of mcp.remove.
type MCPRemoveParams struct {
	ID     string            `json:"id"`
	Agents []usage.CLI       `json:"agents"`
	Expect *MCPRemovalExpect `json:"expect,omitempty"`
}

// MCPCopyManyParams is the params of mcp.copyMany.
type MCPCopyManyParams struct {
	IDs []string  `json:"ids"`
	To  usage.CLI `json:"to"`
}

// MCPRemoveManyParams is the params of mcp.removeMany: each server as mcp.remove takes it.
type MCPRemoveManyParams struct {
	Servers []MCPRemoveParams `json:"servers"`
}

// MCPRemovalExpect is what the person was shown before a removal: the agents that keep the server. The files change outside
// SpaceVibe, so a removal that would leave it with others, or with none, is refused (409) instead of done unasked.
type MCPRemovalExpect struct {
	StillHave []string `json:"stillHave"`
}

// MCPEnabledParams is the params of mcp.setEnabled. Project is needed for Claude Code and refused for Codex.
type MCPEnabledParams struct {
	ID      string    `json:"id"`
	Agent   usage.CLI `json:"agent"`
	Project string    `json:"project,omitempty"`
	Enabled *bool     `json:"enabled"`
}

// MCPCopy is mcp.copy.
func (s *Service) MCPCopy(ctx context.Context, p MCPCopyParams) (EntryResult, error) {
	return s.mcpWrite(ctx, []usage.CLI{p.To}, func(tx *Tx) (Entry, error) { return tx.copyMCP(ctx, []string{p.ID}, p.To) })
}

// MCPCopyMany is mcp.copyMany (BL-SKILLS-15): one edit of the target's file and one entry, all or nothing.
func (s *Service) MCPCopyMany(ctx context.Context, p MCPCopyManyParams) (EntryResult, error) {
	if err := need(len(p.IDs) > 0, "Pick at least one MCP server to copy."); err != nil {
		return EntryResult{}, err
	}
	return s.mcpWrite(ctx, []usage.CLI{p.To}, func(tx *Tx) (Entry, error) {
		return tx.copyMCP(ctx, slices.Compact(slices.Sorted(slices.Values(p.IDs))), p.To)
	})
}

// MCPRemove is mcp.remove.
func (s *Service) MCPRemove(ctx context.Context, p MCPRemoveParams) (EntryResult, error) {
	return s.mcpWrite(ctx, p.Agents, func(tx *Tx) (Entry, error) { return tx.removeMCP(ctx, []MCPRemoveParams{p}) })
}

// MCPRemoveMany is mcp.removeMany (BL-SKILLS-15): one edit per agent's file and one entry, all or nothing.
func (s *Service) MCPRemoveMany(ctx context.Context, p MCPRemoveManyParams) (EntryResult, error) {
	if err := need(len(p.Servers) > 0, "Pick at least one MCP server to remove."); err != nil {
		return EntryResult{}, err
	}
	var agents []usage.CLI
	seen := map[string]bool{}
	for _, server := range p.Servers {
		if err := need(!seen[server.ID], "An MCP server was picked twice."); err != nil {
			return EntryResult{}, err
		}
		seen[server.ID] = true
		if err := requireMCPAgents(server.Agents); err != nil {
			return EntryResult{}, err
		}
		agents = append(agents, server.Agents...)
	}
	return s.mcpWrite(ctx, agents, func(tx *Tx) (Entry, error) { return tx.removeMCP(ctx, p.Servers) })
}

// MCPSetEnabled is mcp.setEnabled.
func (s *Service) MCPSetEnabled(ctx context.Context, p MCPEnabledParams) (EntryResult, error) {
	return s.mcpWrite(ctx, []usage.CLI{p.Agent}, func(tx *Tx) (Entry, error) {
		if p.Enabled == nil {
			return Entry{}, coreerr.New("enabled is required.")
		}
		return tx.switchMCP(ctx, p.ID, p.Agent, p.Project, *p.Enabled)
	})
}

func requireMCPAgents(agents []usage.CLI) error {
	if err := requireCLIs(agents); err != nil {
		return err
	}
	for _, agent := range agents {
		if agent != usage.Claude && agent != usage.Codex {
			return coreerr.New("An agent must be claude or codex.")
		}
	}
	return nil
}

func (s *Service) mcpWrite(ctx context.Context, agents []usage.CLI, write func(tx *Tx) (Entry, error)) (EntryResult, error) {
	if err := ctx.Err(); err != nil {
		return EntryResult{}, err
	}
	if err := requireMCPAgents(agents); err != nil {
		return EntryResult{}, err
	}
	entry, err := lockedContext(ctx, s.roots, func(tx *Tx) (Entry, error) {
		if err := tx.PrepareMutation(); err != nil {
			return Entry{}, err
		}
		return write(tx)
	})
	return EntryResult{Entry: entry.Ref()}, err
}

func (tx *Tx) findMCP(ctx context.Context, id string) (mcp.Server, mcp.Snapshot, error) {
	snap, err := mcp.Read(ctx, tx.r, nil)
	if err != nil {
		return mcp.Server{}, snap, err
	}
	server, ok := snap.Find(id)
	if !ok {
		return mcp.Server{}, snap, fail(mcpChangedMessage, coreerr.StatusConflict)
	}
	return server, snap, nil
}

// mcpNamed is the label's word for the servers of a write.
func mcpNamed(names []string) string {
	if len(names) == 1 {
		return "the MCP server " + names[0]
	}
	return itoa(len(names)) + " MCP servers"
}

// amongMany puts the server's name before a refusal when several were picked, which alone would not say whose it is.
func amongMany(name string, many bool, err error) error {
	if err == nil || !many {
		return err
	}
	return fail(name+": "+err.Error(), statusOf(err))
}

// copyMCP copies the servers in one edit, so their ops share its restore. Each is checked before anything is written.
func (tx *Tx) copyMCP(ctx context.Context, ids []string, to usage.CLI) (Entry, error) {
	snap, err := mcp.Read(ctx, tx.r, nil)
	if err != nil {
		return Entry{}, err
	}
	table := "mcpServers"
	if to == usage.Codex {
		table = "mcp_servers"
	}
	names := make([]string, len(ids))
	copies := make([]mcp.Conversion, len(ids))
	for i, id := range ids {
		server, ok := snap.Find(id)
		if !ok {
			return Entry{}, fail(mcpChangedMessage, coreerr.StatusConflict)
		}
		names[i] = server.Name
		if copies[i], err = tx.mcpCopyOf(server, snap, to); err != nil {
			return Entry{}, amongMany(server.Name, len(ids) > 1, err)
		}
	}
	wrote := make([]string, len(ids))
	as := func(edit Op) []Op {
		ops := make([]Op, len(ids))
		for i, name := range names {
			ops[i] = mcpOp(to, mcpAdded, []string{table, name}, edit, member("wrote", ojson.String(wrote[i])))
		}
		return ops
	}
	text := "Copied " + mcpNamed(names) + " to " + label(to)
	tx.named(text)
	var edit *Op
	if to == usage.Claude {
		edit, err = tx.applyJSONAs(tx.r.ClaudeState, nil, func(doc *ojson.Document) (*ojson.Document, error) {
			for i, name := range names {
				path := steps([]string{table, name})
				if _, there := doc.Get(path...); there {
					return nil, fail(mcpChangedMessage, coreerr.StatusConflict)
				}
				wrote[i] = valueHash(copies[i].JSON)
				var err error
				if doc, err = mcpLayout(doc.Set(path, copies[i].JSON)); err != nil {
					return nil, err
				}
			}
			return doc, nil
		}, as)
	} else {
		edit, err = tx.applyTOML(func(data []byte) ([]byte, error) {
			var tables []toml.NewTable
			for _, c := range copies {
				tables = append(tables, c.Tables...)
			}
			next, err := toml.AppendTables(data, tables)
			if err != nil {
				return nil, err
			}
			for i, name := range names {
				text, err := toml.ExtractTable(next, []string{table, name})
				if err != nil {
					return nil, err
				}
				wrote[i] = hashes.SHA256Hex(text)
			}
			return next, nil
		}, as)
	}
	if err != nil {
		return Entry{}, err
	}
	if edit == nil {
		return Entry{}, fail(mcpChangedMessage, coreerr.StatusConflict)
	}
	return tx.RecordMutation(text, as(*edit))
}

// mcpCopyOf is the server's definition for the agent, or why it cannot get one.
func (tx *Tx) mcpCopyOf(server mcp.Server, snap mcp.Snapshot, to usage.CLI) (mcp.Conversion, error) {
	refuse := func(message string) (mcp.Conversion, error) {
		return mcp.Conversion{}, fail(message, coreerr.StatusConflict)
	}
	source, target, understood := server.Claude, server.Codex, snap.CodexKnown
	if to == usage.Claude {
		source, target, understood = server.Codex, server.Claude, snap.ClaudeKnown
	}
	if server.Source != mcp.User || source == nil {
		return mcp.Conversion{}, fail("This MCP server cannot be copied.", coreerr.StatusForbidden)
	}
	if target != nil {
		return refuse(label(to) + " already has an MCP server named " + server.Name + ".")
	}
	if !understood {
		return refuse("SpaceVibe could not read all MCP servers of " + label(to) + ", so nothing was copied.")
	}
	if !slices.Contains(snap.Agents, to) || (to == usage.Claude && !pathExists(tx.r.ClaudeState)) {
		return refuse(label(to) + " has not been started on this Mac yet.")
	}
	converted := mcp.Convert(to.Other(), server.Name, source.Raw)
	if converted.Refused != "" {
		return refuse(converted.Refused + ", so it was not copied.")
	}
	return converted, nil
}

// check refuses a removal that would leave the server with other agents than the person was shown.
func (e *MCPRemovalExpect) check(server mcp.Server, agents []usage.CLI) error {
	if e == nil {
		return nil
	}
	kept := []string{}
	if server.Claude != nil && !slices.Contains(agents, usage.Claude) {
		kept = append(kept, string(usage.Claude))
	}
	if server.Codex != nil && !slices.Contains(agents, usage.Codex) {
		kept = append(kept, string(usage.Codex))
	}
	if !sameSet(e.StillHave, kept) {
		return fail(server.Name+" changed since the list was read, so nothing was removed. Look at it again first.", coreerr.StatusConflict)
	}
	return nil
}

// mcpRemovals finds each picked server and refuses what cannot go.
func mcpRemovals(snap mcp.Snapshot, picks []MCPRemoveParams) ([]mcp.Server, error) {
	servers := make([]mcp.Server, len(picks))
	for i, pick := range picks {
		server, ok := snap.Find(pick.ID)
		if !ok {
			return nil, fail(mcpChangedMessage, coreerr.StatusConflict)
		}
		if server.Source != mcp.User && server.Source != mcp.Local {
			return nil, amongMany(server.Name, len(picks) > 1, fail("SpaceVibe does not remove the MCP servers of a plugin or a shared project file.", coreerr.StatusForbidden))
		}
		if err := pick.Expect.check(server, pick.Agents); err != nil {
			return nil, err // it names the server
		}
		if (server.Claude == nil && slices.Contains(pick.Agents, usage.Claude)) || (server.Codex == nil && slices.Contains(pick.Agents, usage.Codex)) {
			return nil, amongMany(server.Name, len(picks) > 1, fail(mcpChangedMessage, coreerr.StatusConflict))
		}
		servers[i] = server
	}
	return servers, nil
}

// removeMCP takes the servers from their agents: one edit per file, whose ops share its restore. Claude Code's file goes
// first, because its lock can take seconds: what the person was shown is checked again once it is held, and by then neither
// file has lost anything.
func (tx *Tx) removeMCP(ctx context.Context, picks []MCPRemoveParams) (Entry, error) {
	find := func() ([]mcp.Server, error) {
		snap, err := mcp.Read(ctx, tx.r, nil)
		if err != nil {
			return nil, err
		}
		return mcpRemovals(snap, picks)
	}
	servers, err := find()
	if err != nil {
		return Entry{}, err
	}
	names := make([]string, len(servers))
	var from []usage.CLI
	shown := false
	for i, pick := range picks {
		names[i] = servers[i].Name
		from = append(from, pick.Agents...)
		shown = shown || pick.Expect != nil
	}
	from = dedupe(from)
	if len(picks) > 1 {
		slices.Sort(from) // Claude Code first, whichever server came first
	}
	text := "Removed " + mcpNamed(names) + " from " + labels(from)
	tx.named(text)
	var ops []Op
	for _, agent := range []usage.CLI{usage.Claude, usage.Codex} {
		var paths [][]string
		for i, pick := range picks {
			if !slices.Contains(pick.Agents, agent) {
				continue
			}
			path := []string{"mcpServers", names[i]}
			if agent == usage.Codex {
				path[0] = "mcp_servers"
			} else if servers[i].Source == mcp.Local {
				path = append([]string{"projects", servers[i].Project}, path...)
			}
			paths = append(paths, path)
		}
		if len(paths) == 0 {
			continue
		}
		as := func(edit Op) []Op {
			out := make([]Op, len(paths))
			for i, path := range paths {
				out[i] = mcpOp(agent, mcpRemoved, path, edit)
			}
			return out
		}
		var edit *Op
		if agent == usage.Claude {
			edit, err = tx.applyJSONAs(tx.r.ClaudeState, nil, func(doc *ojson.Document) (*ojson.Document, error) {
				if shown {
					if _, err := find(); err != nil {
						return nil, err
					}
				}
				for _, path := range paths {
					if _, there := doc.Get(steps(path)...); !there {
						return nil, fail(mcpChangedMessage, coreerr.StatusConflict)
					}
					var err error
					if doc, err = mcpLayout(doc.Remove(steps(path))); err != nil {
						return nil, err
					}
					if _, twice := doc.Get(steps(path)...); twice {
						return nil, fail("~/.claude.json has two MCP servers named "+path[len(path)-1]+". Take one out by hand first.", coreerr.StatusConflict)
					}
				}
				return doc, nil
			}, as)
		} else {
			edit, err = tx.applyTOML(func(data []byte) ([]byte, error) {
				for _, path := range paths {
					var err error
					if data, _, err = toml.RemoveTable(data, path); err != nil {
						return nil, amongMany(path[len(path)-1], len(picks) > 1, unsafeTOMLError())
					}
				}
				return data, nil
			}, as)
		}
		if err == nil && edit == nil {
			err = fail(mcpChangedMessage, coreerr.StatusConflict)
		}
		if err != nil {
			return Entry{}, tx.AfterRollback(ops, err)
		}
		ops = append(ops, as(*edit)...)
	}
	return tx.RecordMutation(text, ops)
}

func (tx *Tx) switchMCP(ctx context.Context, id string, agent usage.CLI, project string, enabled bool) (Entry, error) {
	server, snap, err := tx.findMCP(ctx, id)
	if err != nil {
		return Entry{}, err
	}
	word := "Turned off"
	if enabled {
		word = "Turned on"
	}
	if agent == usage.Codex {
		if project != "" {
			return Entry{}, coreerr.New("Codex turns an MCP server on or off everywhere, not in one project.")
		}
		if server.Codex == nil || (server.CodexState == mcp.On) == enabled {
			return Entry{}, fail(mcpChangedMessage, coreerr.StatusConflict)
		}
		had := ojson.Null()
		if v, ok := server.Codex.Raw.Member("enabled"); ok {
			if _, isBool := v.BoolValue(); !isBool {
				return Entry{}, fail("SpaceVibe cannot read whether Codex has this MCP server turned on. Nothing was changed.", coreerr.StatusConflict)
			}
			had = v
		}
		path := []string{"mcp_servers", server.Name}
		as := func(edit Op) []Op {
			return []Op{mcpOp(agent, mcpSwitch, path, edit, member("had", had), member("now", ojson.Bool(enabled)))}
		}
		text := word + " the MCP server " + server.Name + " in Codex"
		tx.named(text)
		edit, err := tx.applyTOML(func(data []byte) ([]byte, error) { return toml.SetBool(data, path, "enabled", enabled) }, as)
		if err != nil {
			return Entry{}, err
		}
		if edit == nil {
			return Entry{}, fail(mcpChangedMessage, coreerr.StatusConflict)
		}
		return tx.RecordMutation(text, as(*edit))
	}

	if server.Claude == nil || server.Source == mcp.Shared || (server.Source == mcp.Local && server.Project != project) {
		return Entry{}, fail("SpaceVibe cannot turn this MCP server on or off there.", coreerr.StatusForbidden)
	}
	if !slices.Contains(snap.Projects, project) {
		return Entry{}, fail("Claude Code does not know that project.", coreerr.StatusNotFound)
	}
	off := server.ClaudeState == mcp.Off || slices.Contains(server.OffIn, project)
	if off != enabled {
		return Entry{}, fail(mcpChangedMessage, coreerr.StatusConflict)
	}
	change := mcpOff
	if enabled {
		change = mcpOn
	}
	path := []string{"projects", project, "disabledMcpServers"}
	as := func(edit Op) []Op {
		return []Op{mcpOp(agent, change, path, edit, member("token", ojson.String(server.Token())))}
	}
	text := word + " the MCP server " + server.Name + " in " + filepath.Base(project)
	tx.named(text)
	edit, err := tx.applyJSONAs(tx.r.ClaudeState, nil, func(doc *ojson.Document) (*ojson.Document, error) {
		return listed(doc, path, server.Token(), !enabled)
	}, as)
	if err != nil {
		return Entry{}, err
	}
	if edit == nil {
		return Entry{}, fail(mcpChangedMessage, coreerr.StatusConflict)
	}
	return tx.RecordMutation(text, as(*edit))
}

// listed puts the token in the list at path, or takes every copy of it out.
func listed(doc *ojson.Document, path []string, token string, in bool) (*ojson.Document, error) {
	at := steps(path)
	value, _ := doc.Get(at...)
	items, isList := value.ArrayValue()
	if in {
		for _, item := range items {
			if s, ok := item.StringValue(); ok && s == token {
				return doc, nil
			}
		}
		return mcpLayout(doc.Append(ojson.String(token), at))
	}
	if !isList {
		return doc, nil
	}
	for i, item := range slices.Backward(items) {
		if s, ok := item.StringValue(); ok && s == token {
			var err error
			if doc, err = mcpLayout(doc.Remove(append(slices.Clone(at), ojson.Index(i)))); err != nil {
				return nil, err
			}
		}
	}
	return doc, nil
}

func steps(path []string) []ojson.Step {
	out := make([]ojson.Step, len(path))
	for i, key := range path {
		out[i] = ojson.Key(key)
	}
	return out
}

func mcpLayout(doc *ojson.Document, err error) (*ojson.Document, error) {
	if err != nil {
		return nil, fail("The MCP servers in ~/.claude.json have an unexpected layout. Nothing was changed.", coreerr.StatusConflict)
	}
	return doc, nil
}

func unsafeTOMLError() error {
	return fail("SpaceVibe cannot change this MCP server in Codex's config.toml safely, because of the way the file is written. Nothing was changed.", coreerr.StatusConflict)
}

// applyTOML edits Codex's config.toml. Whatever the editor cannot do safely is refused with one sentence; a refusal of this
// package keeps its own.
func (tx *Tx) applyTOML(change func(data []byte) ([]byte, error), as func(edit Op) []Op) (*Op, error) {
	return tx.applyAs(inventory.CodexConfig(tx.r), nil, func(text *string) (*string, error) {
		next, err := change([]byte(deref(text)))
		if err != nil {
			if _, ours := coreerr.As(err); ours {
				return nil, err
			}
			return nil, unsafeTOMLError()
		}
		if text == nil && len(next) == 0 {
			return nil, nil // no file, and nothing to put in one
		}
		out := string(next)
		return &out, nil
	}, as)
}

func valueHash(v ojson.Value) string {
	text, err := ojson.Pretty(v)
	if err != nil {
		return ""
	}
	return hashes.SHA256Hex([]byte(text))
}

func mcpOp(agent usage.CLI, change string, path []string, restore Op, more ...ojson.Member) Op {
	keys := make([]ojson.Value, len(path))
	for i, key := range path {
		keys[i] = ojson.String(key)
	}
	members := []ojson.Member{
		member("type", ojson.String(opMCP)), member("agent", ojson.String(string(agent))), member("change", ojson.String(change)),
		member("path", ojson.Array(keys...)),
	}
	members = append(members, more...)
	return Op{ojson.Object(append(members, member("restore", restore.JSON))...)}
}

// mcpChange is what an MCP op says it did.
type mcpChange struct {
	op     Op
	change string
	path   []string
}

func (c mcpChange) name() string { return c.path[len(c.path)-1] }

// severalMCP: the ops are about more than one server. One server removed from both agents is two ops of one server.
func severalMCP(ops []Op) bool {
	first := ""
	for _, op := range ops {
		path, _ := op.JSON.Member("path")
		keys, _ := path.ArrayValue()
		if op.Type() != opMCP || len(keys) < 2 {
			continue
		}
		name, _ := keys[len(keys)-1].StringValue()
		id := "/" + name
		if len(keys) == 4 { // a project's own server
			project, _ := keys[1].StringValue()
			id = project + id
		}
		if first != "" && id != first {
			return true
		}
		first = id
	}
	return false
}

// undoMCP reverses the ops of one edit. It puts the file back byte for byte while it still holds what the edit wrote. Claude
// Code rewrites ~/.claude.json all the time, so after that only these changes are reversed, and only when each server is still
// as the edit left it. Undo of a copy never takes the last copy: Remove asks about that one first (AT3).
// `many`: the entry is about several servers, so a refusal has to name its own.
func (tx *Tx) undoMCP(ops []Op, many bool) (putBack, error) {
	restore, ok := ops[0].restoreOp()
	if !ok {
		return nil, fail(unknownEntryMessage, coreerr.StatusBadRequest)
	}
	agent, _ := ops[0].str("agent")
	changes := make([]mcpChange, len(ops))
	var added []string
	for i, op := range ops {
		c := mcpChange{op: op}
		pathValue, _ := op.JSON.Member("path")
		items, _ := pathValue.ArrayValue()
		for _, item := range items {
			key, _ := item.StringValue()
			c.path = append(c.path, key)
		}
		own, _ := op.str("agent")
		c.change, _ = op.str("change")
		if own != agent || !mcpPath(agent, c.change, c.path) {
			return nil, fail(unknownEntryMessage, coreerr.StatusBadRequest)
		}
		if c.change == mcpAdded {
			added = append(added, c.name())
		}
		changes[i] = c
	}
	backup, _ := restore.str("backup")
	edited, err := opField(restore, "file")
	if err != nil {
		return nil, err
	}
	var back putBack
	var last error
	// Asked once the lock is held, because the other agent's file can change during the wait for it.
	notLast := func() error {
		if len(added) > 0 {
			last = tx.refuseLastMCP(agent, added)
		}
		return last
	}
	err = tx.withFileLock(edited, func() error {
		if err := notLast(); err != nil {
			return err
		}
		back, err = tx.undoFileEditLocked(restore, edited)
		return err
	})
	if err == nil || last != nil || statusOf(err) != coreerr.StatusConflict || tx.stateBusy {
		return back, err
	}
	savedCopy := sync.OnceValues(func() ([]byte, error) {
		data, err := readRegular(backup, -1)
		if err != nil {
			return nil, fail("The saved copy of the MCP server is gone, so it was left alone.", coreerr.StatusConflict)
		}
		return data, nil
	})
	// Parsed once for all of them: Claude Code's lock is held meanwhile, and its file can be large.
	savedState := sync.OnceValues(func() (*ojson.Document, error) {
		data, err := savedCopy()
		if err != nil {
			return nil, err
		}
		return ParseObject(strings.ToValidUTF8(string(data), ""), "The saved copy")
	})
	return tx.reversible(func() (*Op, error) {
		if agent == string(usage.Codex) {
			if err := notLast(); err != nil {
				return nil, err
			}
			return tx.applyTOMLUndo(changes, many, savedCopy)
		}
		return tx.ApplyJSON(tx.r.ClaudeState, nil, func(doc *ojson.Document) (*ojson.Document, error) {
			if err := notLast(); err != nil {
				return nil, err
			}
			for _, c := range changes {
				var err error
				if doc, err = undoMCPJSON(doc, c, savedState); err != nil {
					return nil, amongMany(c.name(), many, err)
				}
			}
			return doc, nil
		})
	})
}

// refuseLastMCP refuses when the agent has one of the servers and the other one does not. A file that cannot be read may hold it or
// not, so it counts as the worse case: Undo has no limit on the size of a file, the read of the servers has one.
func (tx *Tx) refuseLastMCP(agent string, names []string) error {
	snap, err := mcp.Read(context.Background(), tx.r, nil)
	if err != nil {
		return err
	}
	for _, name := range names {
		if err := refuseLast(snap, agent, name); err != nil {
			return err
		}
	}
	return nil
}

func refuseLast(snap mcp.Snapshot, agent, name string) error {
	server, _ := snap.Find(mcp.Server{Source: mcp.User, Name: name}.ID())
	cli := usage.CLI(agent)
	own, ownRead, other, otherRead := server.Claude, snap.ClaudeKnown, server.Codex, snap.CodexKnown
	if cli == usage.Codex {
		own, ownRead, other, otherRead = other, otherRead, own, ownRead
	}
	if other != nil || (own == nil && ownRead) {
		return nil
	}
	const instead = " To take it out all the same, use Remove on the MCP servers page."
	unread := func(cli usage.CLI, next string) error {
		return fail("SpaceVibe could not read whether "+label(cli)+" still has "+name+", so Undo could take its last copy."+next, coreerr.StatusConflict)
	}
	switch {
	case own == nil: // the page has no row to remove it from
		return unread(cli, " Undo again when its file can be read.")
	case !otherRead:
		return unread(cli.Other(), instead)
	}
	return fail("Only "+label(cli)+" has "+name+" now, so Undo would take its last copy."+instead, coreerr.StatusConflict)
}

// mcpPath: a journal is a file anyone can edit, so Undo edits only the places these writes touch.
func mcpPath(agent, change string, path []string) bool {
	if agent == string(usage.Codex) {
		return len(path) == 2 && path[0] == "mcp_servers" && (change == mcpAdded || change == mcpRemoved || change == mcpSwitch)
	}
	switch change {
	case mcpAdded:
		return len(path) == 2 && path[0] == "mcpServers"
	case mcpRemoved:
		return (len(path) == 2 && path[0] == "mcpServers") || (len(path) == 4 && path[0] == "projects" && path[2] == "mcpServers")
	case mcpOn, mcpOff:
		return len(path) == 3 && path[0] == "projects" && path[2] == "disabledMcpServers"
	}
	return false
}

func undoMCPJSON(doc *ojson.Document, c mcpChange, savedState func() (*ojson.Document, error)) (*ojson.Document, error) {
	op, change, path := c.op, c.change, c.path
	at := steps(path)
	now, there := doc.Get(at...)
	switch change {
	case mcpAdded:
		if !there {
			return doc, nil
		}
		if wrote, _ := op.str("wrote"); wrote != valueHash(now) {
			return nil, mcpSinceError()
		}
		return mcpLayout(doc.Remove(at))
	case mcpRemoved:
		if there {
			return nil, mcpBackError()
		}
		old, err := savedState()
		if err != nil {
			return nil, err
		}
		value, ok := old.Get(at...)
		if !ok {
			return nil, fail(unknownEntryMessage, coreerr.StatusBadRequest)
		}
		return mcpLayout(doc.Set(at, value))
	}
	token, ok := op.str("token")
	if !ok {
		return nil, fail(unknownEntryMessage, coreerr.StatusBadRequest)
	}
	return listed(doc, path, token, change == mcpOn)
}

func (tx *Tx) applyTOMLUndo(changes []mcpChange, many bool, savedCopy func() ([]byte, error)) (*Op, error) {
	return tx.applyTOML(func(data []byte) ([]byte, error) {
		for _, c := range changes {
			next, refusal, err := undoMCPTOML(data, c, savedCopy)
			if refusal == nil && err != nil {
				refusal = unsafeTOMLError()
			}
			if refusal != nil {
				return nil, amongMany(c.name(), many, refusal)
			}
			data = next
		}
		return data, nil
	}, nil)
}

// undoMCPTOML reverses one change. A refusal has its own sentence; any other error is the editor's.
func undoMCPTOML(data []byte, c mcpChange, savedCopy func() ([]byte, error)) (next []byte, refusal, err error) {
	table, tableErr := toml.ExtractTable(data, c.path)
	switch c.change {
	case mcpAdded:
		if tableErr == toml.ErrTableMissing {
			return data, nil, nil
		}
		if wrote, _ := c.op.str("wrote"); tableErr == nil && wrote != hashes.SHA256Hex(table) {
			return nil, mcpSinceError(), nil
		}
		next, _, err = toml.RemoveTable(data, c.path)
		return next, nil, err
	case mcpRemoved:
		if tableErr == nil {
			return nil, mcpBackError(), nil
		}
		old, err := savedCopy()
		if err != nil {
			return nil, err, nil
		}
		raw, err := toml.ExtractTable(old, c.path)
		if err != nil {
			return nil, nil, err
		}
		next, err = toml.AppendRaw(data, c.path, raw)
		return next, nil, err
	}
	nowValue, _ := c.op.JSON.Member("now")
	wrote, _ := nowValue.BoolValue()
	if current, ok := toml.Read(strings.TrimPrefix(string(data), "\ufeff")).Value(c.path, "enabled"); !ok || current.Kind != toml.KindBool || current.Bool != wrote {
		return nil, mcpSinceError(), nil
	}
	had, _ := c.op.JSON.Member("had")
	if on, isBool := had.BoolValue(); isBool {
		next, err = toml.SetBool(data, c.path, "enabled", on)
	} else {
		next, err = toml.RemoveKey(data, c.path, "enabled")
	}
	return next, nil, err
}

func mcpSinceError() error {
	return fail("The MCP server changed since this edit, so it was left alone.", coreerr.StatusConflict)
}

func mcpBackError() error {
	return fail("This MCP server is already back. Undo the later change first.", coreerr.StatusConflict)
}

// restoreOp is the file edit inside a hook or MCP op.
func (o Op) restoreOp() (Op, bool) {
	restore, ok := o.JSON.Member("restore")
	if !ok || restore.Kind() != ojson.KindObject {
		return Op{}, false
	}
	r := Op{restore}
	return r, r.Type() == "file-edited"
}

// checkMCP is containment.checkOp for an MCP op.
func (c *containment) checkMCP(op Op) error {
	restore, ok := op.restoreOp()
	if !ok {
		return fail(unknownEntryMessage, coreerr.StatusBadRequest)
	}
	file, _ := restore.str("file")
	want := c.r.ClaudeState
	if agent, _ := op.str("agent"); agent == string(usage.Codex) {
		want = inventory.CodexConfig(c.r)
	}
	if roots.ResolvedPath(file) != roots.ResolvedPath(want) {
		return fail(outsideManagedMessage, coreerr.StatusBadRequest)
	}
	return c.checkOp(restore)
}
