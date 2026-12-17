// Cycles the prerendered hero scene through its four beats while the hero is on
// screen, by setting data-beat on #hero-scene. Under reduced motion it holds
// beat 2, the "needs you" moment.

const BEAT_MS = [2600, 3400, 2400, 3600] as const;

export function startHero(): void {
  const hero = document.querySelector<HTMLElement>(".hero");
  const scene = document.getElementById("hero-scene");
  if (!hero || !scene) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let beat = 0;
  let timer = 0;
  let visible = true;
  const stop = () => {
    window.clearTimeout(timer);
    timer = 0;
  };
  const tick = () => {
    scene.dataset.beat = String(beat + 1);
    timer = window.setTimeout(() => {
      beat = (beat + 1) % 4;
      tick();
    }, BEAT_MS[beat]);
  };
  const sync = () => {
    stop();
    hero.toggleAttribute("data-paused", !visible);
    if (reduced.matches) {
      scene.dataset.beat = "2";
      return;
    }
    if (visible) tick();
    else scene.dataset.beat ||= "1";
  };
  reduced.addEventListener("change", sync);
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    sync();
  }).observe(hero);
  sync();
}
