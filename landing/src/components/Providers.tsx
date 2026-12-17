import { ProviderMark, type ProviderMarkKey } from "./ProviderMark";
import { Icon } from "./Icon";
import { Frame, SECTION_HEADING, TwoLineHeading, DOCS_URL } from "./ui";

interface ProviderCell {
  readonly key: ProviderMarkKey;
  readonly name: string;
  /** Slug under /docs/providers. */
  readonly slug: string;
  readonly blurb: string;
  /** Border classes that draw the grid lines at 2 and 5 columns. */
  readonly edges: string;
}

// Providers come from docs/providers.md.
const PROVIDERS: readonly ProviderCell[] = [
  {
    key: "claudeAgent",
    name: "Claude Code",
    slug: "claude-code",
    blurb: "Your installed Claude Code runtime and account",
    edges: "border-r border-b",
  },
  {
    key: "codex",
    name: "Codex",
    slug: "codex",
    blurb: "Your installed and signed-in Codex CLI",
    edges: "border-b sm:border-r",
  },
  {
    key: "opencode",
    name: "OpenCode",
    slug: "opencode",
    blurb: "Your local OpenCode runtime and model providers",
    edges: "border-r border-b",
  },
  {
    key: "cursor",
    name: "Cursor",
    slug: "cursor",
    blurb: "Your local Cursor agent runtime and account",
    edges: "border-b sm:border-r",
  },
  {
    key: "devin",
    name: "Devin",
    slug: "devin",
    blurb: "Your installed and signed-in Devin CLI",
    edges: "border-r sm:border-r-0 border-b",
  },
  {
    key: "antigravity",
    name: "Antigravity",
    slug: "antigravity",
    blurb: "Your installed and signed-in Antigravity CLI",
    edges: "border-b sm:border-b-0 sm:border-r",
  },
  {
    key: "grok",
    name: "Grok Build",
    slug: "grok",
    blurb: "Your configured Grok Build runtime and access",
    edges: "border-r border-b sm:border-b-0",
  },
  {
    key: "pi",
    name: "Pi",
    slug: "pi",
    blurb: "Pi and the model providers configured through it",
    edges: "border-b sm:border-b-0 sm:border-r",
  },
  {
    key: "omp",
    name: "Oh My Pi",
    slug: "omp",
    blurb: "Your Oh My Pi runtime and model providers",
    edges: "border-r",
  },
  {
    key: "droid",
    name: "Factory Droid",
    slug: "factory-droid",
    blurb: "Your installed and signed-in Droid runtime",
    edges: "",
  },
];

function ProviderCellLink({ provider }: { provider: ProviderCell }) {
  const edges = provider.edges ? `${provider.edges} border-[#262626] ` : "";
  return (
    <a
      className={`group relative block p-6 ${edges}hover:bg-[#1b1b1b] transition-colors`}
      href={`${DOCS_URL}/providers/${provider.slug}`}
    >
      <ProviderMark provider={provider.key} className="w-5 h-5 text-[#fcfcfc]" />
      <Icon
        name="arrowUpRight"
        className="w-3.5 h-3.5 text-[#8f8f8f] absolute top-6 right-6 opacity-0 group-hover:opacity-100 transition-opacity"
      />
      <div className="mt-3 text-[15px] font-medium text-[#fcfcfc]">{provider.name}</div>
      <div className="mt-1 text-[13px] leading-[20px] text-[#8f8f8f]">{provider.blurb}</div>
    </a>
  );
}

export function ProvidersGrid() {
  return (
    <section className="w-full border-b border-[#262626]" id="providers">
      <Frame className="py-24">
        <TwoLineHeading className={SECTION_HEADING} muted="Your agents" strong="on your machine" />
        <p className="mt-4 max-w-xl text-[15px] leading-[24px] text-[#8f8f8f]">
          SpaceVibe runs the agent CLIs you already have installed and signed in.
        </p>
        <div className="mt-12 grid grid-cols-2 sm:grid-cols-5">
          {PROVIDERS.map((provider) => (
            <ProviderCellLink key={provider.key} provider={provider} />
          ))}
        </div>
        <p className="mt-4 text-[13px] leading-[20px] text-[#8f8f8f]">
          Availability can differ between releases.
        </p>
      </Frame>
    </section>
  );
}
