import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Segmented } from '@/components/ui/segmented'
import type { Verdict } from '@shared/wire'
import { LITERAL } from '../equipment/cells'
import { PanelFrame } from '../equipment/PanelFrame'
import { autoSkips } from './permission-mode'
import { noEffect, VERDICTS, type RuleRow } from './rule-rows'
import { ruleSentence } from './rule-sentence'

export const ONE_FILE = 'This file only. Other files and managed settings can still change what Claude Code does.'
const SHORT_CODE = 60 // characters; the sentence cuts a longer text, which the Rule field shows in full
const FITS_THE_TITLE = 36 // characters; a longer rule is cut there

// A long rule breaks at its spaces first, so an option such as --config is not split after its dashes.
export const RuleText = ({ rule }: { rule: string }) =>
  rule.split(/(\s+)/).map((part, i) => (i % 2 ? part : <span key={i} className="inline-block max-w-full">{part}</span>))

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-2xs font-medium text-muted-foreground">{label}</dt>
      {children}
    </div>
  )
}

export function RulePanel({ row, busy, short, onClose, onVerdict, onRemove }: {
  row: RuleRow
  busy: boolean
  short: (path: string) => string
  onClose: () => void
  onVerdict: (to: Verdict) => void
  onRemove: () => void
}) {
  const sentence = ruleSentence(row)
  return (
    <PanelFrame name={row.rule} mono busy={busy} onClose={onClose} onRemove={onRemove}>
      {sentence && <p>{sentence.map((part, i) => (typeof part === 'string' ? part : <span key={i} className={cn(LITERAL, 'font-mono text-xs wrap-anywhere')}>{part.code.length > SHORT_CODE ? `${part.code.slice(0, SHORT_CODE - 1)}…` : part.code}</span>))}</p>}
      {row.useInstead && <p className="text-warn-text wrap-anywhere">{noEffect(row.useInstead)}</p>}
      <dl className="flex flex-col gap-3">
        {row.rule.length > FITS_THE_TITLE && (
          <Field label="Rule">
            <dd className="font-mono text-xs wrap-anywhere whitespace-pre-wrap"><RuleText rule={row.rule} /></dd>
          </Field>
        )}
        <Field label="File">
          <dd>{row.file.name}</dd>
          <dd className="font-mono text-xs wrap-anywhere text-muted-foreground">{short(row.file.path)}</dd>
        </Field>
        {!row.useInstead && (
          <Field label="Covers">
            <dd>{[...row.covers, ...(row.wide ? ['whole tool'] : [])].join(' · ')}</dd>
          </Field>
        )}
      </dl>
      <section className="flex flex-col gap-2">
        <h3 className="text-2xs font-medium text-muted-foreground">Verdict</h3>
        <Segmented label="Verdict" options={VERDICTS} value={row.verdict} disabled={busy} onChange={onVerdict} />
        {row.open && <p className="text-xs text-warn-text">Whole tool, no prompt.</p>}
        {autoSkips(row) && <p className="text-xs text-muted-foreground">Auto mode sets this rule aside: Claude Code checks each command itself there.</p>}
        <p className="text-xs text-muted-foreground">{ONE_FILE}</p>
      </section>
    </PanelFrame>
  )
}
