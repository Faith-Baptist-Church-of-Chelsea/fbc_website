import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

// The painting sign-up page gets its own light chrome: no menu, no footer,
// no chat bubble — a volunteer tool, not a public page. It is kept out of
// search engines here (noindex) and in robots.ts, and it is not in any menu.
export const metadata: Metadata = {
  title: { default: "Church Painting", template: "%s | Church Painting" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function PaintLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="bg-navy px-4 py-3 text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <Link href="/paint" className="flex items-center gap-3">
            <Image src="/images/logo-header.png" alt="Faith Baptist Church" width={820} height={178} className="h-8 w-auto" />
          </Link>
          <span className="text-sm font-semibold uppercase tracking-wider text-brand-400">Church Painting</span>
        </div>
      </header>
      <main id="main-content" className="flex-1 bg-slate-50">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">{children}</div>
      </main>
    </>
  );
}
