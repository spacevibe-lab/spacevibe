import { SIZES, type PageKey } from "./content";

/** A picture of an app page; a phone gets its own cut, because a whole page would shrink past reading. */
export function Shot({ kind, page, phone = page, alt, eager = false }: { kind: "window" | "row"; page: PageKey; phone?: string; alt: string; eager?: boolean }) {
  const [width, height] = SIZES[kind];
  return (
    <picture>
      <source media="(max-width: 700px)" srcSet={`/app/phone-${phone}.webp`} width={SIZES.phone[0]} height={SIZES.phone[1]} />
      <img src={`/app/${kind}-${page}.webp`} width={width} height={height} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" />
    </picture>
  );
}
