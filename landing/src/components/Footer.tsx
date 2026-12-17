import { BrandMark } from "./brand";
import { DOCS_URL, REPO_URL } from "./ui";

const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Download", href: "#download" },
      { label: "Releases", href: "#releases" },
      { label: "Docs", href: DOCS_URL },
    ],
  },
  {
    title: "Learn",
    links: [
      { label: "Quickstart", href: `${DOCS_URL}/getting-started/first-task` },
      { label: "Providers", href: "#providers" },
      { label: "Core concepts", href: `${DOCS_URL}/getting-started/core-concepts` },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "GitHub", href: REPO_URL },
      { label: "Report an issue", href: `${REPO_URL}/issues` },
      { label: "License", href: LICENSE_URL },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="w-full bg-[#131313]">
      <div className="max-w-[1120px] mx-auto border-x border-[#262626] px-6 sm:px-12 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-12 pb-16">
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <div className="text-[13px] font-medium text-[#fcfcfc] mb-3">{column.title}</div>
              <ul className="text-[14px] text-[#8f8f8f]">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a
                      className="h-8 inline-flex items-center hover:text-[#fcfcfc] transition-colors"
                      href={link.href}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="pt-8 border-t border-[#262626] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2.5">
            <BrandMark />
            <span className="font-heading text-[20px] leading-[28px] text-[#8f8f8f]">
              SpaceVibe
            </span>
          </div>
          <span className="text-[13px] leading-[20px] text-[#8f8f8f]">
            <a className="hover:text-[#fcfcfc] transition-colors" href={LICENSE_URL}>
              MIT licensed
            </a>{" "}
            · macOS, Windows, Linux
          </span>
        </div>
      </div>
    </footer>
  );
}
