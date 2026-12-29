package mutate

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"winch.spacevibe.dev/core/internal/coreerr"
	"winch.spacevibe.dev/core/internal/mcp"
	"winch.spacevibe.dev/core/internal/usage"
)

// BL-SKILLS-15: mcp.copyMany and mcp.removeMany write the picked servers as one entry, one Undo.

const codexConfig = ".codex/config.toml"

// newManyHome is newMCPHome with a second server for each direction.
func newManyHome(t *testing.T) mcpHome {
	h := newMCPHome(t)
	h.write(claudeState, strings.Replace(h.read(claudeState), `"old"`, `"notion": { "type": "http", "url": "https://mcp.notion.com/mcp" }, "old"`, 1))
	h.write(codexConfig, h.read(codexConfig)+"\n[mcp_servers.sentry]\nurl = \"https://mcp.sentry.dev/mcp\"\n")
	return h
}

func (h mcpHome) copyMany(to usage.CLI, names ...string) (EntryResult, error) {
	h.t.Helper()
	var ids []string
	for _, name := range names {
		ids = append(ids, h.id(mcp.User, name))
	}
	return h.s.MCPCopyMany(context.Background(), MCPCopyManyParams{IDs: ids, To: to})
}

func (h mcpHome) pick(source mcp.Source, name string, stillHave []string, agents ...usage.CLI) MCPRemoveParams {
	h.t.Helper()
	return MCPRemoveParams{ID: h.id(source, name), Agents: agents, Expect: &MCPRemovalExpect{StillHave: stillHave}}
}

func (h mcpHome) removeMany(picks ...MCPRemoveParams) (EntryResult, error) {
	return h.s.MCPRemoveMany(context.Background(), MCPRemoveManyParams{Servers: picks})
}

// mixedPicks takes servers of both files, one of them from both agents and one of a project.
func (h mcpHome) mixedPicks() []MCPRemoveParams {
	return []MCPRemoveParams{
		h.pick(mcp.User, "exa", nil, usage.Codex),
		h.pick(mcp.User, "memory", nil, usage.Codex, usage.Claude),
		h.pick(mcp.User, "linear", nil, usage.Claude),
		h.pick(mcp.Local, "mine", nil, usage.Claude),
	}
}

func sameServers(t *testing.T, before, after mcp.Snapshot) {
	t.Helper()
	if len(after.Servers) != len(before.Servers) {
		t.Errorf("%d servers, was %d", len(after.Servers), len(before.Servers))
	}
	for _, s := range before.Servers {
		now, ok := after.Find(s.ID())
		if !ok || (s.Claude == nil) != (now.Claude == nil) || (s.Codex == nil) != (now.Codex == nil) {
			t.Errorf("%s: %+v, was %+v", s.Name, now, s)
			continue
		}
		if (s.Claude != nil && !now.Claude.Raw.Equal(s.Claude.Raw)) || (s.Codex != nil && !now.Codex.Raw.Equal(s.Codex.Raw)) {
			t.Errorf("%s came back different", s.Name)
		}
	}
}

func TestMCPManyAndUndo(t *testing.T) {
	ctx := context.Background()
	for _, tt := range []struct {
		name, label string
		count       int
		do          func(h mcpHome) (EntryResult, error)
		has, lacks  []string // in the two files together
	}{
		{"copy to Codex", "Copied 2 MCP servers to Codex", 2, func(h mcpHome) (EntryResult, error) { return h.copyMany(usage.Codex, "linear", "notion", "linear") },
			[]string{"[mcp_servers.linear]", "[mcp_servers.linear.http_headers]", "[mcp_servers.notion]"}, nil},
		{"copy to Claude Code", "Copied 2 MCP servers to Claude Code", 2, func(h mcpHome) (EntryResult, error) { return h.copyMany(usage.Claude, "exa", "sentry") },
			[]string{`"exa"`, `"sentry"`}, nil},
		{"copy one", "Copied the MCP server exa to Claude Code", 1, func(h mcpHome) (EntryResult, error) { return h.copyMany(usage.Claude, "exa") }, []string{`"exa"`}, nil},
		{"remove from both files", "Removed 4 MCP servers from Claude Code and Codex", 5, func(h mcpHome) (EntryResult, error) { return h.removeMany(h.mixedPicks()...) },
			[]string{`"notion"`, "[mcp_servers.sentry]", "[tui]"}, []string{"linear", "memory", `"mine"`, "[mcp_servers.exa]"}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			h := newManyHome(t)
			claude, codex := h.read(claudeState), h.read(codexConfig)
			before := must(mcp.Read(ctx, h.roots(), nil))
			res := must(tt.do(h))
			if res.Entry.Label != tt.label || res.Entry.Count != tt.count {
				t.Errorf("entry %+v", res.Entry)
			}
			both := h.read(claudeState) + h.read(codexConfig)
			for _, text := range tt.has {
				if !strings.Contains(both, text) {
					t.Errorf("does not hold %s", text)
				}
			}
			for _, text := range tt.lacks {
				if strings.Contains(both, text) {
					t.Errorf("still holds %s", text)
				}
			}
			if strings.Contains(h.read(".spacevibe/journal.json"), "fixture-secret") {
				t.Error("the journal holds a secret")
			}
			must(h.s.Undo(ctx, IDParams{ID: res.Entry.ID}))
			if h.read(claudeState) != claude || h.read(codexConfig) != codex {
				t.Error("Undo did not give back the same bytes")
			}

			// Both files rewritten before Undo: only these changes are reversed.
			res = must(tt.do(h))
			h.write(claudeState, strings.Replace(h.read(claudeState), `"numStartups": 3`, `"numStartups": 4`, 1))
			h.write(codexConfig, strings.Replace(h.read(codexConfig), `"gpt"`, `"gpt-new"`, 1))
			must(h.s.Undo(ctx, IDParams{ID: res.Entry.ID}))
			if !strings.Contains(h.read(claudeState), `"numStartups": 4`) || !strings.Contains(h.read(codexConfig), "gpt-new") {
				t.Error("Undo took back a change that was not ours")
			}
			sameServers(t, before, must(mcp.Read(ctx, h.roots(), nil)))
		})
	}
}

// One server that cannot go or be copied stops all of them, and the refusal says which one.
func TestMCPManyIsAllOrNothing(t *testing.T) {
	h := newManyHome(t)
	claude, codex := h.read(claudeState), h.read(codexConfig)
	linear := h.pick(mcp.User, "linear", nil, usage.Claude)
	for _, tt := range []struct {
		name   string
		status int
		want   string
		do     func() (EntryResult, error)
	}{
		{"no server to copy", 400, "Pick at least one", func() (EntryResult, error) { return h.copyMany(usage.Codex) }},
		{"no server to remove", 400, "Pick at least one", func() (EntryResult, error) { return h.removeMany() }},
		{"a server with no agent", 400, "Pick at least one CLI", func() (EntryResult, error) { return h.removeMany(linear, MCPRemoveParams{ID: "x"}) }},
		{"picked twice", 400, "picked twice", func() (EntryResult, error) { return h.removeMany(linear, linear) }},
		{"already there", 409, "memory: Codex already has", func() (EntryResult, error) { return h.copyMany(usage.Codex, "linear", "memory") }},
		{"SSE to Codex", 409, "old: ", func() (EntryResult, error) { return h.copyMany(usage.Codex, "linear", "old") }},
		{"a gone one", 409, "already changed", func() (EntryResult, error) {
			return h.removeMany(linear, MCPRemoveParams{ID: "mcp:user:x", Agents: []usage.CLI{usage.Claude}})
		}},
		{"a shared one", 403, "shared: ", func() (EntryResult, error) {
			return h.removeMany(linear, h.pick(mcp.Shared, "shared", nil, usage.Claude))
		}},
		{"not in that agent", 409, "exa: ", func() (EntryResult, error) {
			return h.removeMany(linear, MCPRemoveParams{ID: h.id(mcp.User, "exa"), Agents: []usage.CLI{usage.Claude}})
		}},
		{"the last copy, shown with another", 409, "exa changed since the list was read", func() (EntryResult, error) {
			return h.removeMany(linear, h.pick(mcp.User, "exa", []string{"claude"}, usage.Codex))
		}},
	} {
		_, err := tt.do()
		if err == nil {
			t.Errorf("%s: not refused", tt.name)
		} else if got := wantErr(t, err, tt.status); !strings.Contains(got, tt.want) || strings.Contains(got, "fixture-secret") {
			t.Errorf("%s: message %q", tt.name, got)
		}
	}
	if h.read(claudeState) != claude || h.read(codexConfig) != codex {
		t.Error("a refused write changed a file")
	}
}

// Codex's file cannot be edited: what Claude Code's lost comes back, and there is no entry.
func TestMCPRemoveManyRollsBack(t *testing.T) {
	h := newManyHome(t)
	h.write(codexConfig, "mcp_servers.exa.cwd = \"/x\"\n"+codexMCP)
	claude, codex := h.read(claudeState), h.read(codexConfig)
	_, err := h.removeMany(h.mixedPicks()...)
	if err == nil {
		t.Fatal("not refused")
	}
	if got := wantErr(t, err, coreerr.StatusConflict); !strings.HasPrefix(got, "exa: SpaceVibe cannot change this MCP server") {
		t.Errorf("message %q", got)
	}
	if h.read(claudeState) != claude || h.read(codexConfig) != codex {
		t.Error("a part of the removal stayed")
	}
	if got := historyOf(t, h.roots()); len(got) != 0 {
		t.Errorf("history %+v", got)
	}
}

// Only one of the picked servers is in the file that refuses: the message still has to say which.
func TestMCPManyNamesTheOneServerOfAFile(t *testing.T) {
	h := newManyHome(t)
	picks := []MCPRemoveParams{h.pick(mcp.User, "linear", nil, usage.Claude), h.pick(mcp.User, "exa", nil, usage.Codex)}
	h.write(codexConfig, "mcp_servers.exa.cwd = \"/x\"\n"+codexMCP)
	_, err := h.removeMany(picks...)
	if err == nil {
		t.Fatal("not refused")
	}
	if got := wantErr(t, err, coreerr.StatusConflict); !strings.HasPrefix(got, "exa: ") {
		t.Errorf("removal: %q", got)
	}
	h.write(codexConfig, codexMCP)
	res, err := h.removeMany(picks...)
	if err != nil {
		t.Fatal(err)
	}
	h.write(codexConfig, h.read(codexConfig)+"\n[mcp_servers.exa]\ncommand = \"other\"\n")
	_, err = h.s.Undo(context.Background(), IDParams{ID: res.Entry.ID})
	if err == nil {
		t.Fatal("Undo was not refused")
	}
	if got := wantErr(t, err, coreerr.StatusConflict); !strings.HasPrefix(got, "exa: ") {
		t.Errorf("undo: %q", got)
	}
}

// While SpaceVibe waits for Claude Code's lock, Codex's file loses the other copy of one of them: all stay, in both files.
func TestMCPRemoveManyChecksAgainAfterTheWait(t *testing.T) {
	h := newManyHome(t)
	lock := h.path(claudeState + ".lock")
	if err := os.Mkdir(lock, 0o755); err != nil {
		t.Fatal(err)
	}
	picks := []MCPRemoveParams{h.pick(mcp.User, "sentry", nil, usage.Codex), h.pick(mcp.User, "linear", nil, usage.Claude), h.pick(mcp.User, "memory", []string{"codex"}, usage.Claude)}
	claude := h.read(claudeState)
	done := make(chan error)
	go func() {
		_, err := h.removeMany(picks...)
		done <- err
	}()
	time.Sleep(200 * time.Millisecond) // it has read both files and waits
	codex := strings.Replace(h.read(codexConfig), "[mcp_servers.memory]", "[mcp_servers.other]", 1)
	h.write(codexConfig, codex)
	if err := os.Remove(lock); err != nil {
		t.Fatal(err)
	}
	err := <-done
	if err == nil {
		t.Fatal("not refused")
	}
	if got := wantErr(t, err, coreerr.StatusConflict); !strings.HasPrefix(got, "memory changed since") {
		t.Errorf("message %q", got)
	}
	if h.read(claudeState) != claude || h.read(codexConfig) != codex {
		t.Error("a server went")
	}
}

// One of the copies is the only one by now: Undo leaves them all and names it.
func TestMCPUndoOfCopyManyKeepsTheLastOne(t *testing.T) {
	for _, later := range []string{"", "\n# later\n"} {
		h := newManyHome(t)
		res := must(h.copyMany(usage.Codex, "linear", "notion"))
		h.write(claudeState, strings.Replace(h.read(claudeState), `"notion"`, `"other"`, 1))
		h.write(codexConfig, h.read(codexConfig)+later)
		before := h.read(codexConfig)
		_, err := h.s.Undo(t.Context(), IDParams{ID: res.Entry.ID})
		if err == nil {
			t.Fatal("not refused")
		}
		if got := wantErr(t, err, coreerr.StatusConflict); !strings.HasPrefix(got, "Only Codex has notion now, ") {
			t.Errorf("message %q", got)
		}
		if h.read(codexConfig) != before {
			t.Error("a refused Undo changed the file")
		}
	}
}

// One of the servers was edited, or put back, since: Undo refuses whole and names it.
func TestMCPUndoOfManyLeavesLaterEditsAlone(t *testing.T) {
	h := newManyHome(t)
	copied := must(h.copyMany(usage.Codex, "linear", "notion"))
	h.write(codexConfig, strings.Replace(h.read(codexConfig), "mcp.notion.com", "mine.example", 1))
	removed := must(h.removeMany(h.pick(mcp.User, "memory", []string{"codex"}, usage.Claude), h.pick(mcp.User, "old", nil, usage.Claude)))
	h.write(claudeState, strings.Replace(h.read(claudeState), `"linear"`, `"old": { "command": "x" }, "linear"`, 1))
	claude, codex := h.read(claudeState), h.read(codexConfig)
	for id, name := range map[string]string{copied.Entry.ID: "notion: ", removed.Entry.ID: "old: "} {
		_, err := h.s.Undo(t.Context(), IDParams{ID: id})
		if err == nil {
			t.Fatalf("%snot refused", name)
		}
		if got := wantErr(t, err, coreerr.StatusConflict); !strings.HasPrefix(got, name) {
			t.Errorf("message %q", got)
		}
	}
	if h.read(claudeState) != claude || h.read(codexConfig) != codex {
		t.Error("a refused Undo changed a file")
	}
}

// The core died between the two files: the entry holds what happened, and its Undo brings those servers back.
func TestInterruptedMCPRemoveMany(t *testing.T) {
	h := newManyHome(t)
	r := h.roots()
	claude, codex := h.read(claudeState), h.read(codexConfig)
	must(h.removeMany(h.mixedPicks()...))
	loseEntry(t, h.tempHome, r)
	h.write(codexConfig, codex)
	got := historyOf(t, r)
	if len(got) != 1 || got[0].Count != 3 {
		t.Fatalf("history %+v", got)
	}
	must(Undo(r, got[0].ID))
	if h.read(claudeState) != claude || h.read(codexConfig) != codex {
		t.Error("the servers did not come back")
	}
}
