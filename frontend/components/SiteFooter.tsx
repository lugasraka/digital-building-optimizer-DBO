import Link from "next/link";

export const REPO_URL =
  "https://github.com/lugasraka/digital-building-optimizer-DBO";

export const AUTHOR = {
  name: "Raka Adrianto",
  role: "Sustainability PM",
  githubUrl: "https://github.com/lugasraka",
  linkedinUrl: "https://www.linkedin.com/in/lugasraka/",
};

const linkClass = "hover:text-brand-700 hover:underline underline-offset-4";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-5 text-xs text-slate-600">
        <p>
          Built by{" "}
          <span className="font-medium text-slate-800">{AUTHOR.name}</span> ·
          prototype, not investment-grade
        </p>
        <nav aria-label="Footer links" className="flex flex-wrap gap-4">
          <Link href="/about" className={linkClass}>
            About
          </Link>
          <Link href="/methods" className={linkClass}>
            Data &amp; Methods
          </Link>
          <a
            href={AUTHOR.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            GitHub ↗
          </a>
          <a
            href={AUTHOR.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            LinkedIn ↗
          </a>
        </nav>
      </div>
    </footer>
  );
}
