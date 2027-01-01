// Emails a guest their link to an FBC Studio video call. The only caller is the
// FBC Studio app on the church Mac, which sends the same host key it uses with
// the call server (call.fbcchelsea.org). The key is not stored here: the call
// server is asked whether it accepts it, so it only ever changes in one place.
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import site from "@/content/site.json";
import { callInviteEmail } from "@/lib/call-invite-email";
import { makeRateLimiter } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const KEY_CHECK_URL = "https://call.fbcchelsea.org/api/call/ice";
const LINK = /^https:\/\/call\.fbcchelsea\.org\/call\/[A-Za-z0-9-]{12,40}$/;
const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

// Only the church can get this far, so one shared bucket is enough.
const limited = makeRateLimiter(20, 60 * 60 * 1000);

const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

/** One line of typed text: control characters removed, trimmed, cut to length. */
const line = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, max) : "";

export async function POST(req: NextRequest) {
  const hostKey = req.headers.get("x-host-key");
  if (!hostKey) return fail("not_allowed", 403);
  try {
    const check = await fetch(KEY_CHECK_URL, {
      headers: { "x-host-key": hostKey },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (check.status === 403) return fail("not_allowed", 403);
    if (!check.ok) return fail("unavailable", 502);
  } catch {
    return fail("unavailable", 502);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
    if (!body || typeof body !== "object") return fail("bad_request", 400);
  } catch {
    return fail("bad_request", 400);
  }

  const name = line(body.name, 80);
  const title = line(body.title, 80);
  const when = line(body.when, 120);
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const link = typeof body.link === "string" ? body.link : "";

  if (!name || !title) return fail("missing_field", 400);
  if (email.length > 254 || !EMAIL.test(email)) return fail("bad_email", 400);
  if (!LINK.test(link)) return fail("bad_link", 400);
  if (limited("invite")) return fail("too_many", 429);

  const key = process.env.RESEND_API_KEY;
  if (!key) return fail("send_failed", 502);

  const message = callInviteEmail({ name, link, title, when: when || undefined });
  try {
    const { error } = await new Resend(key).emails.send({
      from: "Faith Baptist Church of Chelsea <calls@fbcchelsea.org>",
      to: [email],
      replyTo: site.emails.assistantPastor,
      ...message,
    });
    if (error) {
      console.warn("[call-invite] send failed:", error.message);
      return fail("send_failed", 502);
    }
  } catch (err) {
    console.warn("[call-invite] send failed:", err instanceof Error ? err.message : err);
    return fail("send_failed", 502);
  }
  return NextResponse.json({ ok: true });
}
