import { DownloadButton, Frame, GitHubButton, TwoLineHeading } from "./ui";

export function ClosingCta() {
  return (
    <section className="w-full border-b border-[#262626]" id="download">
      <Frame className="py-40 text-center">
        <TwoLineHeading
          className="font-heading text-[44px] leading-[52px] sm:text-[64px] sm:leading-[72px]"
          muted="Stop checking every chat"
          strong="Let the sidebar tell you"
        />
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <DownloadButton>
            <span>Download</span>
          </DownloadButton>
          <GitHubButton />
        </div>
        <p className="mt-5 text-[12px] leading-[18px] text-[#8f8f8f]">
          Open source (MIT). Early-stage software: interfaces still change.
        </p>
      </Frame>
    </section>
  );
}
