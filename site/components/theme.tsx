import { Monitor, Moon, Sun } from "lucide-react";

const THEMES = [
  ["light", "Light", Sun],
  ["dark", "Dark", Moon],
  ["system", "Same as system", Monitor],
] as const;

/** Light, dark or the system's choice. globals.css reads the checked radio, so no script runs and nothing is stored. */
export function Theme() {
  return (
    <fieldset className="theme">
      <legend className="sr">Theme</legend>
      {THEMES.map(([value, label, Icon]) => (
        <label key={value} title={label}>
          <input type="radio" name="theme" id={`theme-${value}`} value={value} defaultChecked={value === "system"} />
          <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
          <span className="sr">{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
