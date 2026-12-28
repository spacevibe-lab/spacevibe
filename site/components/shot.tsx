import { SHOTS, type ShotName } from "./content";

/** A picture of the app; a phone gets its own cut, because a whole page would shrink past reading. */
export function Shot({ name, phone, alt, eager = false }: { name: ShotName; phone?: ShotName; alt: string; eager?: boolean }) {
  const [width, height] = SHOTS[name];
  return (
    <picture>
      {phone && <source media="(max-width: 700px)" srcSet={`/app/${phone}.webp`} width={SHOTS[phone][0]} height={SHOTS[phone][1]} />}
      <img src={`/app/${name}.webp`} width={width} height={height} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" />
    </picture>
  );
}
