import { BrandMark } from "./brand";
import { Icon } from "./Icon";
import { DOCS_URL, REPO_URL, RELEASES_URL } from "./ui";

const NAV_LINKS = [
  { label: "Docs", href: DOCS_URL },
  { label: "Releases", href: "#releases" },
  { label: "GitHub", href: REPO_URL },
] as const;

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#262626] bg-[#131313]/90 backdrop-blur-[12px]">
      <div className="max-w-[1120px] mx-auto border-x border-[#262626] px-6 sm:px-12 h-14 flex items-center justify-between">
        {/* This is a plain static site; the Next.js page-link rule does not apply. */}
        {/* oxlint-disable-next-line nextjs/no-html-link-for-pages */}
        <a className="inline-flex items-center gap-2.5" href="/">
          <BrandMark fill="#fcfcfc" size="w-7 h-7" />
          <span className="font-heading text-[20px] leading-[28px] text-[#fcfcfc]">SpaceVibe</span>
        </a>
        <nav className="flex items-center gap-2">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              className="hidden sm:inline-flex items-center h-7 px-3 rounded-lg text-[14px] font-medium text-[#8f8f8f] hover:bg-[#1b1b1b] hover:text-[#fcfcfc] transition-colors"
              href={link.href}
            >
              {link.label}
            </a>
          ))}
          <button
            aria-controls="mobile-nav-panel"
            aria-expanded="false"
            aria-label="Open menu"
            className="sm:hidden w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#fcfcfc] hover:bg-[#1b1b1b] transition-colors"
            id="mobile-menu-btn"
            type="button"
          >
            <Icon name="menu" className="w-4 h-4" />
          </button>
          <a
            className="inline-flex items-center justify-center h-8 px-3.5 sm:ml-2 rounded-lg bg-[#c42878] hover:bg-[#b01c70] text-[#ffffff] text-[14px] font-medium transition-colors"
            href={`${RELEASES_URL}/latest`}
          >
            Download
          </a>
        </nav>
      </div>
      <div
        className="hidden sm:hidden border-t border-[#262626] bg-[#131313]"
        id="mobile-nav-panel"
      >
        <div className="max-w-[1120px] mx-auto border-x border-[#262626] px-6 py-2 flex flex-col">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              className="h-11 flex items-center text-[15px] font-medium text-[#8f8f8f] hover:text-[#fcfcfc] transition-colors"
              href={link.href}
            >
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </header>
  );
}
