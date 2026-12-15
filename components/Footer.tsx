import Image from "next/image";
import Link from "next/link";
import site from "@/content/site.json";
import SubscribeForm from "@/components/SubscribeForm";
import { TranslationLink } from "@/components/TranslationCard";
import { dayName, ES, navLabel, serviceName, type Locale } from "@/lib/i18n";

// Simple monochrome footer icons (currentColor, so hover states just work)
// for Facebook/Instagram/YouTube. Sermon Audio and Church Center use their
// own real icons (public/images/sermon-audio-icon.png, church-center-icon.png
// — downloaded directly from sermonaudio.com and churchcenter.com's own
// favicons) in a small white chip, since both source files are opaque and
// would otherwise show as a white box on this dark footer.
function BrandChip({ src, alt }: { src: string; alt: string }) {
  return (
    <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-md bg-white">
      <Image src={src} alt={alt} width={24} height={24} className="h-full w-full object-cover" />
    </span>
  );
}
function FacebookIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text x="12" y="16.5" textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor">
        f
      </text>
    </svg>
  );
}
function InstagramIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <rect x="3" y="3" width="18" height="18" rx="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" />
    </svg>
  );
}
function YouTubeIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <rect x="2" y="5" width="20" height="14" rx="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <polygon points="10,8.5 16,12 10,15.5" fill="currentColor" />
    </svg>
  );
}
// Site-wide footer, kept deliberately light: service times, address/contact,
// and a short list of the links people actually look for. The full page list
// lives in the header menu — repeating all of it here just adds noise.
const quickLinks = [
  { label: "Plan Your Visit", href: "/plan-your-visit" },
  { label: "Common Questions", href: "/common-questions" },
  { label: "Sermons", href: "/sermons" },
  { label: "Events", href: "/events" },
  { label: "Give", href: "/give" },
  { label: "Contact", href: "/contact" },
];

// extraLinks: menu entries from volunteer-created pages ("Pages" in
// /keystatic set to "Footer links") — passed in by the layout.
export default function Footer({
  extraLinks = [],
  locale = "en",
}: {
  extraLinks?: { label: string; href: string }[];
  locale?: Locale;
}) {
  const es = locale === "es";
  return (
    <footer className="bg-slate-950 text-slate-300">
      <div className="border-b border-slate-800">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              {es ? "Esta semana en Faith" : "This Week at Faith"}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {es ? ES.footer.signupBlurb : <>One email every Monday — that week&rsquo;s events and the latest message.</>}
            </p>
          </div>
          <SubscribeForm dark locale={locale} />
          <p className="mt-2 text-xs text-slate-400">
            <Link href="/weekly-email" className="underline-offset-4 hover:text-white hover:underline">
              {es ? ES.footer.sample : <>What&rsquo;s in it? See a sample →</>}
            </Link>
          </p>
        </div>
      </div>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            {es ? ES.footer.serviceTimes : "Service Times"}
          </h2>
          <ul className="mt-4 space-y-2 text-sm">
            {site.services.map((s) => (
              <li key={`${s.day}-${s.time}`}>
                <span className="font-medium text-white">
                  {dayName(locale, s.day)} {s.time}
                </span>{" "}
                — {serviceName(locale, s.name)}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm">
            <TranslationLink locale={locale} className="font-medium text-brand-400 hover:text-white" />
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            {es ? ES.footer.findUs : "Find Us"}
          </h2>
          <address className="mt-4 space-y-2 text-sm not-italic">
            <p>
              <a href={site.address.mapsUrl} className="hover:text-white">
                {site.address.street}
                <br />
                {site.address.city}, {site.address.state} {site.address.zip}
              </a>
            </p>
            <p className="text-slate-400">{site.address.directionsNote}</p>
            <p>
              <a href={`tel:${site.phone.replace(/\D/g, "")}`} className="hover:text-white">
                {site.phone}
              </a>
            </p>
          </address>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            {es ? ES.footer.quickLinks : "Quick Links"}
          </h2>
          <ul className="mt-4 space-y-2 text-sm">
            {[...quickLinks, ...extraLinks].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-white">
                  {navLabel(locale, l.href, l.label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-6 sm:flex-row sm:justify-between">
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} {site.name}
          </p>
          {/* Right padding keeps the last icons clear of the floating chat
              bubble (bottom-right, ~4.5rem wide) when scrolled to the bottom. */}
          <p className="flex items-center gap-4 pr-20">
            <a href={site.social.facebook} aria-label="Facebook" className="text-slate-400 hover:text-white">
              <FacebookIcon />
            </a>
            <a href={site.social.instagram} aria-label="Instagram" className="text-slate-400 hover:text-white">
              <InstagramIcon />
            </a>
            <a href={site.social.youtube} aria-label="YouTube" className="text-slate-400 hover:text-white">
              <YouTubeIcon />
            </a>
            {site.social.sermonAudio && (
              <a href={site.social.sermonAudio} aria-label="Sermon Audio">
                <BrandChip src="/images/sermon-audio-icon.png" alt="" />
              </a>
            )}
            <a href={site.links.churchCenter} aria-label="Church Center app">
              <BrandChip src="/images/church-center-icon.png" alt="" />
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
