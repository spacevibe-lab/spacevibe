// Small building blocks that repeat across the page sections.

import type { ReactNode } from "react";
import { GitHubMark } from "./brand";
import { Icon } from "./Icon";

export const RELEASES_URL = "https://github.com/spacevibe-lab/spacevibe/releases";
export const REPO_URL = "https://github.com/spacevibe-lab/spacevibe";
export const DOCS_URL = "https://spacevibe.dev/docs";

/** The 1120px column with side rules that every section sits in. */
export function Frame({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`max-w-[1120px] mx-auto border-x border-[#262626] px-6 sm:px-12 ${className}`}>
      {children}
    </div>
  );
}

/** A heading in two lines: the first muted, the second in full contrast. */
export function TwoLineHeading({
  as: Tag = "h2",
  className,
  muted,
  strong,
  strongClassName = "",
}: {
  as?: "h1" | "h2";
  className: string;
  muted: string;
  strong: string;
  strongClassName?: string;
}) {
  return (
    <Tag className={className}>
      <span className="block text-[#8f8f8f]">{muted}</span>
      <span className={`block text-[#fcfcfc] ${strongClassName}`.trimEnd()}>{strong}</span>
    </Tag>
  );
}

/** The h2 size used by every section except the closing call to action. */
export const SECTION_HEADING =
  "font-heading text-[32px] leading-[40px] sm:text-[36px] sm:leading-[44px] lg:text-[40px] lg:leading-[48px]";

/** A pink text link with a chevron that nudges right on hover. */
export function ArrowLink({
  href,
  spaced = false,
  children,
}: {
  href: string;
  /** Adds the top margin used under a step's body text. */
  spaced?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      className={`group${spaced ? " mt-5" : ""} inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 text-[15px] font-medium text-[#f08cc0] hover:underline`}
      href={href}
    >
      <span>{children}</span>
      <Icon
        name="chevronRight"
        className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
      />
    </a>
  );
}

/** The pink Download button. The label span carries whatever the caller passes. */
export function DownloadButton({ children }: { children: ReactNode }) {
  return (
    <a
      className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#c42878] hover:bg-[#b01c70] text-[#ffffff] text-[15px] font-medium transition-colors"
      href={`${RELEASES_URL}/latest`}
    >
      <Icon name="download" className="w-4 h-4 shrink-0" />
      {children}
    </a>
  );
}

export function GitHubButton() {
  return (
    <a
      className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#1b1b1b] hover:bg-[#242426] text-[#fcfcfc] text-[15px] font-medium transition-colors"
      href={REPO_URL}
    >
      <GitHubMark />
      <span>View on GitHub</span>
    </a>
  );
}
