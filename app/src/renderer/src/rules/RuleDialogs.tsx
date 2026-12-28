import { useEffect, useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupInput } from '@/components/ui/input-group'
import { Segmented } from '@/components/ui/segmented'
import type { RuleCheck, Verdict } from '@shared/wire'
import { UNDO_TEXT } from '../loadout'
import { RuleText } from './RulePanel'
import { noEffect, skippedAllow, STATE_LABEL, VERDICTS, type RuleFile, type RuleRow } from './rule-rows'

// Unlike a hook or a server, a rule goes back only with its whole file, so any later edit of the file ends its Undo.
export function RemoveRulesDialog({ rows, busy, short, onClose, onRemove }: {
  rows: RuleRow[]
  busy: boolean
  short: (path: string) => string
  onClose: () => void
  onRemove: () => void
}) {
  const files = [...Map.groupBy(rows, (r) => r.file.key).values()]
  const many = rows.length > 1
  const them = many ? 'them' : 'it'
  const some = (n: number) => (n === rows.length ? them : `${n} of them`)
  const masked = rows.filter((r) => r.masked).length
  const invalid = rows.filter((r) => !r.masked && !r.valid).length
  const after = [
    masked > 0 && `After that, you need the hidden value to write ${some(masked)} again. SpaceVibe keeps a copy of the old ${files.length > 1 ? 'files' : 'file'}, with that value, for up to 30 days.`,
    invalid > 0 && `After that, you can write ${some(invalid)} again only in the file itself.`,
    masked + invalid === 0 && `After that, you can write ${them} again with Add Rule.`,
  ].filter(Boolean).join(' ')
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader className="min-w-0">
          <AlertDialogTitle className="max-w-full truncate" title={many ? undefined : rows[0].rule}>{many ? `Remove ${rows.length} rules?` : 'Remove this rule?'}</AlertDialogTitle>
          <AlertDialogDescription>
            Claude Code will no longer find {them} in {files.length > 1 ? 'these files; their' : 'this file; its'} other rules and permission mode decide then. Other files stay as they are. {UNDO_TEXT}, until {files.length > 1 ? 'one of the files' : 'the file'} changes. {after}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {/* The light frame the Hooks dialogs have: what is in it goes. */}
        <div className="flex min-w-0 flex-col gap-2 text-xs text-muted-foreground">
          <span id="rules-to-remove">Rules to remove ({rows.length})</span>
          <div className="scroll-fade-b flex max-h-[40vh] flex-col gap-3 overflow-y-auto" role="group" aria-labelledby="rules-to-remove">
            {files.map((own) => (
              <div key={own[0].file.key} className="flex flex-col gap-2">
                <ul className="rounded-lg border" aria-label={`From ${short(own[0].file.path)}`}>
                  {own.map((row) => (
                    <li key={row.key} className="flex flex-col gap-0.5 border-b px-3 py-2 wrap-anywhere last:border-b-0">
                      <span className="font-mono whitespace-pre-wrap text-foreground"><RuleText rule={row.rule} /></span>
                      <span>{[STATE_LABEL[row.verdict], ...row.covers].join(' · ')}</span>
                    </li>
                  ))}
                </ul>
                <span className="wrap-anywhere">
                  From <span className="font-mono">{short(own[0].file.path)}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel size="lg">Cancel</AlertDialogCancel>
          <AlertDialogAction size="lg" disabled={busy} onClick={onRemove}>
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

const EXAMPLES = ['Bash(npm run test:*)', 'Read(./.env)', 'WebFetch(domain:github.com)']

export function AddRuleDialog({ files, first, busy, short, onClose, onAdd }: {
  files: RuleFile[] // the ones a rule can go into
  first: string // the file chosen at the start; when a rule cannot go into it, none is
  busy: boolean
  short: (path: string) => string
  onClose: () => void
  onAdd: (file: RuleFile, verdict: Verdict, rule: string) => void
}) {
  const [key, setKey] = useState(first)
  const [verdict, setVerdict] = useState<Verdict>('ask')
  const [rule, setRule] = useState('')
  const [check, setCheck] = useState<{ of: string; result: RuleCheck } | null>(null)
  const id = useId()
  const file = files.find((f) => f.key === key) // never another one than was chosen
  const text = rule.trim()

  useEffect(() => {
    if (!text) return
    let current = true
    window.winch.call<RuleCheck>('rules.check', { rule: text }).then(
      (result) => current && setCheck({ of: text, result }),
      () => current && setCheck({ of: text, result: { valid: true, message: null, wide: false } }), // the write checks again
    )
    return () => {
      current = false
    }
  }, [text])

  const checked = text && check?.of === text ? check.result : null
  const twin = file?.rows.find((r) => r.rule === text)
  const skipped = verdict === 'allow' && skippedAllow(text) && "Claude Code skips an allow rule with * in the server's name. Use Ask or Deny, or name the server."
  const idle = checked?.useInstead && noEffect(checked.useInstead)
  const problem = checked?.message ?? (skipped || idle || undefined) ?? (twin && `This file already has that rule under ${STATE_LABEL[twin.verdict]}.`)
  const ready = !!file && !!checked?.valid && !twin && !skipped && !idle
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent
        render={
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (ready && !busy) onAdd(file, verdict, text)
            }}
          />
        }
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Add a rule</AlertDialogTitle>
          <AlertDialogDescription>Claude Code reads it from the file you choose. You can undo this.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-xs text-muted-foreground">Rule</label>
            <InputGroup>
              <InputGroupInput
                id={id}
                className="font-mono text-xs"
                autoFocus
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                placeholder="Tool or Tool(pattern)"
                value={rule}
                aria-invalid={!!problem || undefined}
                aria-describedby={`${id}-hint`}
                onChange={(e) => setRule(e.target.value)}
              />
            </InputGroup>
            <p id={`${id}-hint`} className="text-xs text-muted-foreground" role="status">
              {problem ? (
                <span className="text-destructive-text">{problem}</span>
              ) : checked?.wide ? 'Covers the whole tool.' : 'Written as Tool or Tool(pattern).'}
            </p>
            <span className="mt-1.5 text-xs text-muted-foreground">Examples</span>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Examples">
              {EXAMPLES.map((example) => (
                <Button key={example} type="button" variant="outline" size="xs" className="font-mono font-normal text-muted-foreground" onClick={() => setRule(example)}>
                  {example}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">Verdict</span>
            <Segmented label="Verdict" options={VERDICTS} value={verdict} onChange={setVerdict} />
            <p className="text-xs text-warn-text empty:hidden" role="status">{checked?.wide && verdict === 'allow' && 'Whole tool, no prompt.'}</p>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">File</span>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button type="button" variant="outline" size="lg" className="w-full min-w-0 justify-start" aria-label={`File: ${file?.name ?? 'none'}`}>
                    <span className="shrink-0">{file?.name ?? 'Choose a file'}</span>
                    <span className="min-w-0 truncate font-mono text-xs font-normal text-muted-foreground">{file && short(file.shownPath)}</span>
                    <ChevronDown className="ml-auto size-3" strokeWidth={1.75} />
                  </Button>
                }
              />
              <DropdownMenuContent>
                {files.map((f) => (
                  <DropdownMenuItem key={f.key} title={short(f.path)} onClick={() => setKey(f.key)}>
                    <span className="truncate">{f.name}</span>
                    <span className="ml-auto pl-4 text-muted-foreground tabular-nums">{f.exists ? f.rows.length : 'new file'}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <p className="text-xs text-destructive-text empty:hidden" role="status">{!file && 'SpaceVibe cannot write to that file now. Choose another one.'}</p>
          </div>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel size="lg" type="button">Cancel</AlertDialogCancel>
          <AlertDialogAction size="lg" type="submit" disabled={busy || !ready}>
            Add Rule
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
