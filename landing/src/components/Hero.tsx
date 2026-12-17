import { HeroScene } from "./HeroScene";
import { Sky } from "./Sky";
import { DownloadButton, Frame, GitHubButton, TwoLineHeading } from "./ui";

// The shortcut and the download label are the macOS defaults. src/platform.ts
// swaps them for the visitor's platform once the page loads.
export function Hero() {
  return (
    <section className="hero w-full border-b border-[#262626]">
      <Frame className="relative py-24">
        <Sky />
        <TwoLineHeading
          as="h1"
          className="relative font-heading text-[32px] leading-[35px] sm:text-[40px] sm:leading-[44px] xl:text-[44px] xl:leading-[48px] max-w-2xl"
          muted="Run several coding agents"
          strong="Know which one needs you"
          strongClassName="mt-3"
        />
        <p className="mt-6 max-w-[560px] text-[15px] leading-[24px] text-[#8f8f8f]">
          SpaceVibe is a desktop workspace for Claude Code, Codex, OpenCode, Cursor and more. Every
          chat shows whether it is working, done or waiting on you, and{" "}
          <span data-shortcut="next-needs-you">⌥⌘A</span> jumps to the next one that needs you.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <DownloadButton>
            <span data-download-label>Download for macOS</span>
          </DownloadButton>
          <GitHubButton />
        </div>
        <p className="mt-5 text-[12px] leading-[18px] text-[#8f8f8f]">
          Open source (MIT) · macOS, Windows, Linux
        </p>
        <div className="hero-wrap relative mt-12" aria-hidden="true" inert>
          <HeroScene />
        </div>
      </Frame>
    </section>
  );
}
