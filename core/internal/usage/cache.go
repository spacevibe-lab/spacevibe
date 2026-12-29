package usage

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"winch.spacevibe.dev/core/internal/fsx"
	"winch.spacevibe.dev/core/internal/logs"
)

// CacheFileName is the scan cache inside the data folder.
const CacheFileName = "usage-cache.json"

// maxCacheBytes caps how much of the cache is read; a larger file is an empty cache.
const maxCacheBytes = 512 << 20

// errCacheTooLarge stops the chunked read of an oversized cache.
var errCacheTooLarge = errors.New("usage cache is too large")

// cachedFile is one scanned log as the cache keeps it, also after the log is gone (keptRecords). The layout is the one of Node usage and the Swift engine
// (UsageScanCache.swift:3-16) plus rec.hookDays, rec.mcp and rec.skillAt, so their caches still load; their version 2 entries are parsed
// again because their version is below ScanVersion.
type cachedFile struct {
	// V is ScanVersion when the log was parsed.
	V int `json:"v"`
	// Stamp is "<size>:<floor(mtime ms)>": a changed log is parsed again.
	Stamp   string `json:"stamp"`
	CLI     CLI    `json:"cli"`
	Session string `json:"session"`
	// First is the day of the first timestamp; the key is left out when there is none, as Swift's
	// synthesized encoder leaves out a nil optional.
	First *string    `json:"first,omitempty"`
	Rec   fileRecord `json:"rec"`
}

// mtimeMs is the modification time of the log in ms, from the stamp.
func (c cachedFile) mtimeMs() int64 {
	parts := strings.Split(c.Stamp, ":")
	n, err := strconv.ParseInt(parts[len(parts)-1], 10, 64)
	if err != nil {
		return 0
	}
	return n
}

// The raw shapes decode with pointers so a missing or null member rejects the entry, as Swift's synthesized
// Decodable does for a non-optional field. Optional members (First, Last) stay optional.
type (
	rawEntry struct {
		V       *int       `json:"v"`
		Stamp   *string    `json:"stamp"`
		CLI     *string    `json:"cli"`
		Session *string    `json:"session"`
		First   *string    `json:"first"`
		Rec     *rawRecord `json:"rec"`
	}
	rawRecord struct {
		Skill *map[string][]string `json:"skill"`
		Agent *map[string][]string `json:"agent"`
		Hook  *map[string]rawHook  `json:"hook"`
		// HookDays is optional: a version 2 entry (Node, Swift, an older Go) has none and is parsed again anyway.
		HookDays map[string]HookDays `json:"hookDays"`
		// MCP is left out when the log has none.
		MCP map[string][]string `json:"mcp"`
		// SkillAt is left out when no line said where a skill was loaded from.
		SkillAt map[string][]string `json:"skillAt"`
	}
	rawHook struct {
		Runs   *int     `json:"runs"`
		Ms     *float64 `json:"ms"`
		Timed  *int     `json:"timed"`
		Errors *int     `json:"errors"`
		Last   *string  `json:"last"`
	}
)

func (r rawEntry) valid() (cachedFile, bool) {
	if r.V == nil || r.Stamp == nil || r.CLI == nil || r.Session == nil || r.Rec == nil ||
		r.Rec.Skill == nil || r.Rec.Agent == nil || r.Rec.Hook == nil {
		return cachedFile{}, false
	}
	cli := CLI(*r.CLI)
	if cli != Claude && cli != Codex {
		return cachedFile{}, false
	}
	hookDays := r.Rec.HookDays
	if hookDays == nil {
		hookDays = map[string]HookDays{}
	}
	mcp := r.Rec.MCP
	if mcp == nil {
		mcp = map[string][]string{}
	}
	skillAt := r.Rec.SkillAt
	if skillAt == nil {
		skillAt = map[string][]string{}
	}
	rec := fileRecord{Skill: *r.Rec.Skill, Agent: *r.Rec.Agent, Hook: make(map[string]HookTotals, len(*r.Rec.Hook)), HookDays: hookDays, MCP: mcp, SkillAt: skillAt}
	for key, h := range *r.Rec.Hook {
		if h.Runs == nil || h.Ms == nil || h.Timed == nil || h.Errors == nil {
			return cachedFile{}, false
		}
		rec.Hook[key] = HookTotals{Runs: *h.Runs, Ms: *h.Ms, Timed: *h.Timed, Errors: *h.Errors, Last: h.Last}
	}
	return cachedFile{V: *r.V, Stamp: *r.Stamp, CLI: cli, Session: *r.Session, First: r.First, Rec: rec}, true
}

// CachePath is the scan cache file under a data folder.
func CachePath(dataDir string) string { return filepath.Join(dataDir, CacheFileName) }

// loadCache reads the cache; a single bad entry drops only itself. The cache is the only record of use in logs their CLI
// has deleted, so one that is damaged (cut short, no JSON, oversized) gives every entry that can still be read, and those
// become the cache once the damaged file has a second name (setAside). One that cannot be opened gives none and stays where
// it is (saveCache). A path that is not a regular file (a FIFO) is never waited on.
func loadCache(dataDir string) map[string]cachedFile {
	cache, _ := loadCacheReporting(dataDir)
	return cache
}

// loadCacheReporting is loadCache; stuck says the cache is damaged and could not be set
// aside; it must not be written over then.
func loadCacheReporting(dataDir string) (cache map[string]cachedFile, stuck bool) {
	before := cacheInfo(dataDir)
	var data []byte
	err := logs.ForEachChunk(CachePath(dataDir), func(chunk []byte) error {
		if len(data)+len(chunk) > maxCacheBytes {
			return errCacheTooLarge
		}
		data = append(data, chunk...)
		return nil
	})
	out := map[string]cachedFile{}
	if err != nil && !errors.Is(err, errCacheTooLarge) {
		return out, false
	}
	whole := decodeCache(data, out)
	if err == nil && whole {
		return out, false
	}
	if now := cacheInfo(dataDir); now == nil || before == nil || !os.SameFile(before, now) {
		return out, false // another reader has set it aside
	}
	if !setAside(dataDir) {
		return out, true
	}
	saveCache(out, dataDir)
	return out, false
}

// setAside gives the damaged cache a name of its own. It keeps its first name until saveCache replaces it, so a core that
// dies in between, or a full disk, loses nothing: the next read finds both names and goes on.
func setAside(dataDir string) bool {
	cache := fsx.RealPath(CachePath(dataDir))
	info, err := os.Stat(cache)
	if err != nil {
		return false
	}
	names, _ := damagedCaches(dataDir)
	for _, name := range names {
		if other, err := os.Stat(name); err == nil && os.SameFile(info, other) {
			return true
		}
	}
	aside := filepath.Join(dataDir, damagedPrefix+strconv.FormatInt(time.Now().UnixMilli(), 10)+".json")
	// Where a hard link cannot be made (the volume has none, or the cache is a link to another volume) the name itself moves.
	return fsx.HardLink(cache, aside) == nil || fsx.RenameSameVolume(CachePath(dataDir), aside) == nil
}

// decodeCache adds the entries of data to out, in order, up to the first byte that is no JSON; whole says there is none.
func decodeCache(data []byte, out map[string]cachedFile) (whole bool) {
	dec := json.NewDecoder(bytes.NewReader(data))
	if open, err := dec.Token(); err != nil || open != json.Delim('{') {
		return false
	}
	for dec.More() {
		key, err := dec.Token()
		if err != nil {
			return false
		}
		var raw json.RawMessage
		if dec.Decode(&raw) != nil {
			return false
		}
		var entry rawEntry
		if json.Unmarshal(raw, &entry) != nil {
			continue
		}
		if file, ok := entry.valid(); ok {
			out[key.(string)] = file
		}
	}
	if _, err := dec.Token(); err != nil {
		return false
	}
	_, err := dec.Token()
	return errors.Is(err, io.EOF)
}

// damagedPrefix starts the name a damaged cache gets; the rest is when it was found, in ms, and .json.
const damagedPrefix = "usage-cache.damaged-"

// damagedCaches lists the damaged caches that were set aside, oldest first.
func damagedCaches(dataDir string) ([]string, error) {
	entries, err := os.ReadDir(dataDir)
	var out []string
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), damagedPrefix) && strings.HasSuffix(e.Name(), ".json") {
			out = append(out, filepath.Join(dataDir, e.Name()))
		}
	}
	return out, err
}

// cacheProblem is a sentence when use that only the cache knows may be missing, else "". stuck is loadCacheReporting's.
func cacheProblem(dataDir string, stuck bool) string {
	if cacheUnreadable(dataDir) {
		return CachePath(dataDir) + " could not be read, so use in session logs that are gone is not counted."
	}
	if stuck {
		return CachePath(dataDir) + " is damaged and could not be set aside, so use in session logs that are gone may be missing."
	}
	damaged, err := damagedCaches(dataDir)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return dataDir + " could not be listed, so use in session logs that are gone may be missing."
	}
	if len(damaged) == 0 {
		return ""
	}
	return damaged[len(damaged)-1] + " is a damaged copy of SpaceVibe's record of use. What could be read of it is counted, but use in session logs that are gone may be missing. Delete the file to stop seeing this."
}

// cacheUnreadable: something is at the cache's path and cannot be opened as a file.
func cacheUnreadable(dataDir string) bool {
	f, err := fsx.OpenRegular(CachePath(dataDir))
	if err == nil {
		f.Close()
		return false
	}
	return !errors.Is(err, fs.ErrNotExist)
}

// recordsMu is held while records go from the archive to the cache, and while a scan reads the archive and writes the
// cache: a scan between the two steps would see a record in neither. It works inside one core only.
var recordsMu sync.Mutex

// rememberInCache adds the records to the cache, except where the cache has the same reading of the log or a later one,
// and says whether the cache holds them all now. The caller holds recordsMu.
func rememberInCache(dataDir string, records map[string]ArchivedLog) bool {
	cache, stuck := loadCacheReporting(dataDir)
	if stuck {
		return false
	}
	changed := false
	for path, a := range records {
		if had, ok := cache[path]; ok && (had.Stamp == a.file.Stamp && had.V >= a.file.V || (ArchivedLog{file: had}).Continues(a)) {
			continue
		}
		cache[path], changed = a.file, true
	}
	return !changed || saveCache(cache, dataDir)
}

// cacheInfo identifies the cache file on disk, nil when there is none. Every write makes a new file.
func cacheInfo(dataDir string) os.FileInfo {
	info, err := os.Lstat(CachePath(dataDir))
	if err != nil {
		return nil
	}
	return info
}

// readCache is loadCacheReporting for a caller that does not hold recordsMu: a damaged cache is set aside once.
func readCache(dataDir string) (cache map[string]cachedFile, stuck bool) {
	recordsMu.Lock()
	defer recordsMu.Unlock()
	return loadCacheReporting(dataDir)
}

// addRemembered adds to cache, read when the file was before, what was written to the file since. The caller holds
// recordsMu.
func addRemembered(cache map[string]cachedFile, dataDir string, before os.FileInfo) {
	now := cacheInfo(dataDir)
	if now == nil || (before != nil && os.SameFile(before, now) && before.ModTime().Equal(now.ModTime())) {
		return
	}
	for path, file := range loadCache(dataDir) {
		if had, ok := cache[path]; !ok || had.Stamp != file.Stamp || had.V < file.V {
			cache[path] = file
		}
	}
}

// encodeCache writes the cache the way Swift's JSONEncoder does: compact, no HTML escaping, and "/" written
// as "\/". Swift's key order is random per process, so the order here (sorted) is not part of the format.
func encodeCache(cache map[string]cachedFile) ([]byte, error) {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(cache); err != nil {
		return nil, err
	}
	// The only "/" in the output sit inside strings, so escaping every one is safe.
	return bytes.ReplaceAll(bytes.TrimSuffix(buf.Bytes(), []byte("\n")), []byte("/"), []byte(`\/`)), nil
}

// saveCache is best effort: a cache that cannot be written costs the next scan its speed, and the use in logs
// deleted since the last write (keptRecords). A cache that is there and cannot be read is not written over. It says
// whether it was written. The folder is created 0700 and the file is 0600.
func saveCache(cache map[string]cachedFile, dataDir string) bool {
	data, err := encodeCache(cache)
	if err != nil || fsx.MkdirAll(dataDir, 0o700) != nil || cacheUnreadable(dataDir) {
		return false
	}
	return fsx.AtomicWrite(CachePath(dataDir), data, 0o600, fsx.AtomicWriteOptions{}) == nil
}
