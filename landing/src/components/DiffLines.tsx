// Sample diff and terminal lines used by the stages.

/** Colour classes per diff line kind. A line's kind comes from its first character. */
const LINE_CLASS = {
  hunk: "text-[#8f8f8f]",
  context: "text-[#8f8f8f] px-1",
  removed: "text-[#f47067] bg-[rgba(224,46,42,0.08)] px-1 rounded",
  added: "text-[#34d058] bg-[rgba(0,162,64,0.08)] px-1 rounded",
} as const;

function lineClass(line: string): string {
  if (line.startsWith("@@")) return LINE_CLASS.hunk;
  if (line.startsWith("- ")) return LINE_CLASS.removed;
  if (line.startsWith("+ ")) return LINE_CLASS.added;
  return LINE_CLASS.context;
}

/** Diff rows: "@@" hunk header, "- " removed, "+ " added, anything else is context. */
export function DiffLines({ lines }: { lines: readonly string[] }) {
  return (
    <>
      {lines.map((line) => (
        <div key={line} className={lineClass(line)}>
          {line}
        </div>
      ))}
    </>
  );
}

/** Removed and added counts, e.g. "+58 −12". */
export function DiffStat({ added, removed }: { added: number; removed: number }) {
  return (
    <>
      <span className="text-[#34d058]">{`+${added}`}</span>{" "}
      <span className="text-[#f47067]">{`−${removed}`}</span>
    </>
  );
}
