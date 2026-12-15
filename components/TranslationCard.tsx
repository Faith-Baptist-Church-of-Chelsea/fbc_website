import site from "@/content/site.json";
import type { Locale } from "@/lib/i18n";

// The church's own live sermon translation app (translate.fbcchelsea.org,
// a separate app on Fly.io). Listeners read the sermon in Spanish or
// Chinese on their phone a few seconds behind the preacher, or tap Listen
// to hear it. The app refuses to be framed (X-Frame-Options: DENY) and
// there's no way for the site to know whether a service is running, so
// this is always a plain link — never an iframe, never a "live now" dot.
//
// Only the public address is linked. The app's staff pages (/booth and
// friends) are private and must not be mentioned anywhere on the site.
//
// The wording is deliberately trilingual so a visitor who reads little
// English can still spot it. (Spanish/Chinese lines: have a fluent
// speaker check any change.)

const URL = site.links.liveTranslation;
const SHORT = URL.replace(/^https?:\/\//, "");

const T = {
  eyebrow: "Live Translation · Traducción en vivo · 实时翻译",
  en: {
    heading: "Follow the service in Spanish or Chinese on your phone.",
    body: (
      <>
        While the preacher speaks, read the sermon in your language a few seconds behind — or tap{" "}
        <strong>Listen</strong> to hear it (headphones, please). No app to download, no account. Works in the
        room and with the live stream.
      </>
    ),
    fine: "Available while a service is in progress. The translation is done by AI and may contain mistakes.",
  },
  es: {
    heading: "Siga el servicio en español en su teléfono.",
    body: "Lea el sermón en español mientras se predica, o toque Listen para escucharlo (use audífonos). Sin aplicación ni cuenta.",
    fine: "Disponible durante los servicios. La traducción es generada por inteligencia artificial y puede contener errores.",
  },
  zh: {
    heading: "在手机上用中文跟随讲道。",
    body: "讲道进行时可阅读中文字幕，或点击 Listen 收听（请使用耳机）。无需下载应用，无需注册。",
    fine: "仅在聚会进行时可用。翻译由人工智能生成，可能有误。",
  },
  button: "Open · Abrir · 打开 →",
};

function OpenButton({ className }: { className: string }) {
  return (
    <a href={URL} target="_blank" rel="noopener noreferrer" className={className}>
      {T.button}
    </a>
  );
}

/**
 * Full-width light card for content pages (Plan Your Visit, Español).
 * On the Spanish page the Spanish text leads and English follows.
 */
export default function TranslationCard({ locale = "en" }: { locale?: Locale }) {
  const es = locale === "es";
  const lead = es ? T.es : T.en;
  const second = es ? T.en : T.es;
  return (
    <section className="px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">{T.eyebrow}</p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl" lang={es ? "es" : undefined}>
              {lead.heading}
            </h2>
            <p className="mt-3 text-slate-700" lang={es ? "es" : undefined}>
              {lead.body}
            </p>
            <p className="mt-3 text-slate-700" lang={es ? undefined : "es"}>
              {second.heading} {second.body}
            </p>
            <p className="mt-1 text-slate-700" lang="zh-Hans">
              {T.zh.heading}
              {T.zh.body}
            </p>
            <p className="mt-4 text-sm text-slate-500" lang={es ? "es" : undefined}>
              {lead.fine}
            </p>
          </div>
          <div className="text-center md:w-60">
            <OpenButton className="hover-lift inline-block whitespace-nowrap rounded-lg bg-brand-500 px-6 py-3 text-lg font-bold text-white transition-colors hover:bg-brand-600" />
            <p className="mt-2 text-sm text-slate-500">{SHORT}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Compact dark card for the /live sidebar, matching the bulletin card. */
export function TranslationSideCard() {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
      <span className="block text-xs font-bold uppercase tracking-wider text-brand-400">Live translation</span>
      <span className="mt-0.5 block font-bold text-white">Traducción en vivo · 实时翻译</span>
      <p className="mt-2 text-sm text-slate-300">
        Read or listen to the sermon in Spanish or Chinese on your phone — in the room or watching the stream.
      </p>
      <OpenButton className="mt-3 inline-block rounded-md bg-brand-500 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-600" />
      <p className="mt-2 text-xs text-slate-400">AI translation — may contain mistakes.</p>
    </div>
  );
}

/** One-line link for the footer and the homepage hero. */
export function TranslationLink({ className, locale = "en" }: { className: string; locale?: Locale }) {
  const label =
    locale === "es" ? "Traducción en vivo · Live Translation · 实时翻译" : "Live Translation · Traducción en vivo · 实时翻译";
  return (
    <a href={URL} target="_blank" rel="noopener noreferrer" className={className}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" className="mr-1.5 inline-block align-[-3px]">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
      {label}
    </a>
  );
}
