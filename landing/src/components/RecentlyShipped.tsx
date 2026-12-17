import { Icon } from "./Icon";
import { ArrowLink, Frame, RELEASES_URL, SECTION_HEADING, TwoLineHeading } from "./ui";

interface Release {
  readonly date: string;
  readonly version: string;
  readonly title: string;
  readonly channel: string;
}

// Written by hand from tags and CHANGELOG.md. Update it when you cut a release.
const RELEASES: readonly Release[] = [
  {
    date: "12.17",
    version: "v0.1.4",
    title: "The terminal opens as a strip under the chat",
    channel: "Stable",
  },
  { date: "12.17", version: "v0.1.3", title: "The workspace is redesigned", channel: "Stable" },
  { date: "12.16", version: "v0.1.2", title: "A new Diff tab layout", channel: "Stable" },
  {
    date: "12.16",
    version: "v0.1.1",
    title: "First signed release, with the new SpaceVibe mark",
    channel: "Stable",
  },
];

function ReleaseRow({ release }: { release: Release }) {
  return (
    <a
      className="group min-h-[72px] py-3 sm:min-h-0 sm:py-0 sm:h-14 flex items-center justify-between gap-4 hover:bg-[#1b1b1b] transition-colors"
      href={`${RELEASES_URL}/tag/${release.version}`}
    >
      <div className="flex items-start sm:items-center gap-6 min-w-0 flex-1">
        <span className="font-mono text-[15px] leading-[22px] text-[#8f8f8f] group-hover:text-[#fcfcfc] transition-colors w-12 shrink-0">
          {release.date}
        </span>
        <div className="flex flex-col sm:flex-row sm:items-center sm:gap-6 min-w-0 flex-1">
          <span className="font-mono text-[15px] leading-[22px] text-[#fcfcfc] w-16 shrink-0">
            {release.version}
          </span>
          <span className="text-[15px] leading-[22px] text-[#fcfcfc] line-clamp-2 sm:line-clamp-none sm:truncate">
            {release.title}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-5 shrink-0">
        <span className="text-[13px] text-[#8f8f8f] group-hover:text-[#fcfcfc] transition-colors">
          {release.channel}
        </span>
        <Icon
          name="chevronRight"
          className="w-4 h-4 text-[#8f8f8f] group-hover:text-[#fcfcfc] transition-colors"
        />
      </div>
    </a>
  );
}

export function RecentlyShipped() {
  return (
    <section className="w-full border-b border-[#262626]" id="releases">
      <Frame className="py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-4">
            <TwoLineHeading className={SECTION_HEADING} muted="Recently" strong="shipped" />
          </div>
          <div className="lg:col-span-8">
            <div className="border-y border-[#262626] divide-y divide-[#262626]">
              {RELEASES.map((release) => (
                <ReleaseRow key={release.version} release={release} />
              ))}
            </div>
            <div className="mt-6">
              <ArrowLink href={RELEASES_URL}>All releases</ArrowLink>
            </div>
          </div>
        </div>
      </Frame>
    </section>
  );
}
