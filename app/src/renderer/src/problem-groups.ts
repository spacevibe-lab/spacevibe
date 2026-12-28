// Turns the core's sentences about files it could not use into one entry per thing to repair: a file with a mistake in it,
// everything macOS blocks, everything whose permissions are closed. Pure.
import { coreText } from './core-text'

export interface Problem {
  key: string
  cause: 'json' | 'blocked' | 'denied' | 'other'
  title: string // says "{0}" where the one path of the entry stands
  paths: string[] // absolute; what "Show in Finder" selects
  text: string | null
}

interface Read {
  text: string
  path: string | null
  cause: 'json' | 'blocked' | 'denied' | 'unread' | 'other'
  at: string | null
  effect: string | null
}

// The path can hold spaces, so it ends where one of the core's fixed wordings begins.
const SENTENCE = /^(\/.+?) (?:(is not valid JSON)(?: \((line \d+, column \d+)\))?|(?:(?:cannot|could not) be read|is not readable)(?: \((permission denied|blocked by macOS)\))?)(?:, so (.+?))?\.?$/s
const ANY_PATH = /^(\/.+?) (?=(?:is|does|holds|has|could|cannot|points) )/s

function read(sentence: string): Read {
  const text = coreText(sentence)
  const found = SENTENCE.exec(text)
  if (!found) return { text, path: ANY_PATH.exec(text)?.[1] ?? null, cause: 'other', at: null, effect: null }
  const [, path, json, at = null, denial, effect = null] = found
  return { text, path, cause: json ? 'json' : denial === 'blocked by macOS' ? 'blocked' : denial ? 'denied' : 'unread', at, effect }
}

// The project a file belongs to. A file of the home folder's own agents stands for itself: "~" would say too much.
const placeOf = (path: string, home: string | null) => {
  const project = path.replace(/\/\.(?:claude|codex)(?:\/.*)?$/s, '')
  return project === home || project === '' ? path : project
}

const unique = <T>(all: T[]) => [...new Set(all)]
const sentence = (words: string) => `${words[0].toUpperCase()}${words.slice(1)}.`

export function groupProblems(problems: string[], home: string | null): Problem[] {
  const all = unique(problems).map(read)
  const out: Problem[] = []

  const broken = all.filter((p) => p.cause === 'json')
  for (const path of unique(broken.map((p) => p.path!))) {
    const about = broken.filter((p) => p.path === path)
    const at = about.find((p) => p.at)?.at
    const effects = unique(about.flatMap((p) => (p.effect ? [sentence(p.effect)] : [])))
    out.push({ key: path, cause: 'json', title: `{0} is not valid JSON${at ? `: the mistake is at ${at}, or just before` : ''}`, paths: [path], text: [...effects, 'SpaceVibe reads it again when you come back to this window.'].join(' ') })
  }

  const closed = { blocked: [] as string[], denied: [] as string[] }
  const placed = new Set<string>()
  // A place macOS blocks is listed there only, also when a permission is closed in it too.
  for (const cause of ['blocked', 'denied'] as const) {
    for (const place of unique(all.filter((p) => p.cause === cause).map((p) => placeOf(p.path!, home)))) {
      if (!placed.has(place)) closed[cause].push(place)
      placed.add(place)
    }
  }
  if (closed.blocked.length > 0) {
    const many = closed.blocked.length > 1
    out.push({
      key: 'blocked',
      cause: 'blocked',
      title: many ? `macOS does not let SpaceVibe read ${closed.blocked.length} folders` : 'macOS does not let SpaceVibe read {0}',
      paths: closed.blocked,
      text: `What agents have there is not shown. Turn on SpaceVibe's access in System Settings › Privacy & Security › Files & Folders, then come back to this window.`,
    })
  }
  if (closed.denied.length > 0) {
    const many = closed.denied.length > 1
    const single = all.filter((p) => p.cause === 'denied' && p.effect)
    const effects = many || single.length > 1 ? ['What agents have there is not shown.'] : single.map((p) => sentence(p.effect!))
    out.push({
      key: 'denied',
      cause: 'denied',
      title: many ? `SpaceVibe has no permission to read ${closed.denied.length} places` : 'SpaceVibe has no permission to read {0}',
      paths: closed.denied,
      text: [...effects, `Give your account Read & Write under Get Info in Finder, then come back to this window.`].join(' '),
    })
  }

  for (const p of all) {
    if (p.cause === 'other') out.push({ key: p.text, cause: 'other', title: p.path ? p.text.replace(p.path, '{0}') : p.text, paths: p.path ? [p.path] : [], text: null })
    // Said by a reader that does not know why; another one may have said it.
    if (p.cause === 'unread' && !placed.has(placeOf(p.path!, home))) out.push({ key: p.text, cause: 'other', title: p.text.replace(p.path!, '{0}'), paths: [p.path!], text: null })
  }
  return out
}

// What another page's reader knows about the same files, such as the line of a mistake.
export function alsoAbout(problems: string[], others: string[], home: string | null): string[] {
  const places = new Set(problems.map(read).flatMap((p) => (p.path ? [p.path, placeOf(p.path, home)] : [])))
  return others.filter((text) => {
    const { path, cause } = read(text)
    return path !== null && (places.has(path) || (cause !== 'json' && cause !== 'other' && places.has(placeOf(path, home))))
  })
}
