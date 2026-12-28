"use client";

import { useRef, useState, type KeyboardEvent } from "react";

import { PAGES, TOUR } from "./content";
import { Shot } from "./shot";

/** The app window of the first screen, with a tab for each page. */
export function Tour() {
  const [at, setAt] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (event: KeyboardEvent) => {
    const last = TOUR.length - 1;
    const next = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setAt(next);
    tabs.current[next]?.focus();
  };
  const { key, phone, alt } = TOUR[at];
  return (
    <div className="tour">
      <div className="tabs" role="tablist" aria-label="Pages of the app" onKeyDown={move}>
        {TOUR.map((tab, i) => (
          <button
            key={tab.key}
            ref={(el) => { tabs.current[i] = el; }}
            type="button"
            role="tab"
            id={`tab-${tab.key}`}
            aria-selected={i === at}
            aria-controls="tour-window"
            tabIndex={i === at ? 0 : -1}
            onClick={() => setAt(i)}
          >
            {PAGES.find((page) => page.key === tab.key)?.name}
          </button>
        ))}
      </div>
      <div className="window" id="tour-window" role="tabpanel" aria-labelledby={`tab-${key}`}>
        <div className="titlebar" aria-hidden="true"><i /><i /><i /></div>
        <Shot key={key} kind="window" page={key} phone={phone} alt={alt} eager />
      </div>
    </div>
  );
}
