import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SubmitButton from "@/components/paint/SubmitButton";
import { ApprovalChip, BackLink, ERROR_TEXT, Notice, PriorityChip, SAVED_TEXT, StatusChip, field, label } from "@/components/paint/ui";
import { addGroupDay, approveSignup, changePainterCode, logout, removeGroupDay, cancelSignup } from "@/app/paint/actions";
import { codesConfigured, getSession } from "@/lib/paint/auth";
import { computeProgress, dbConfigured, getSetting, listGroupDays, listRooms, listSignups } from "@/lib/paint/db";
import { fmtDate, fmtTime, fmtWeek, todayYmd, weekHasEnded } from "@/lib/paint/dates";
import type { Signup } from "@/lib/paint/types";

export const metadata: Metadata = { title: "Admin" };

type Search = Promise<{ error?: string; saved?: string; cancelled?: string }>;

const h = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// The admin dashboard: ahead/behind numbers, every room with its targets,
// everyone who's coming in date order, group days, and the painter code.
export default async function PaintAdminPage({ searchParams }: { searchParams: Search }) {
  const { error, saved, cancelled } = await searchParams;
  if (!codesConfigured() || !dbConfigured()) redirect("/paint");
  const session = await getSession();
  if (!session) redirect("/paint?next=/paint/admin");
  if (session.role !== "admin") redirect("/paint?error=admin_only");

  const [rooms, signups, groupDays, customCode] = await Promise.all([
    listRooms(),
    listSignups(),
    listGroupDays(true),
    getSetting("painter_code_hash"),
  ]);
  const today = todayYmd();
  const p = computeProgress(rooms, today);
  const ahead = p.difference >= 0;
  const byWeek = rooms
    .slice()
    .sort((a, b) => (a.targetWeek ?? "9999").localeCompare(b.targetWeek ?? "9999") || a.name.localeCompare(b.name));
  const pending = signups.filter((s) => s.approvedAt === null);
  const approved = signups.filter((s) => s.approvedAt !== null);
  const overdue = rooms.filter((r) => r.status !== "finished" && r.targetWeek && weekHasEnded(r.targetWeek, today));

  return (
    <div className="space-y-10">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BackLink href="/paint">Painter view</BackLink>
          <form action={logout}>
            <SubmitButton look="secondary" pendingText="…" className="!min-h-11 !px-4 !py-2 !text-base">
              Sign out
            </SubmitButton>
          </form>
        </div>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Painting admin</h1>
        <p className="mt-1 text-base text-slate-600">Today is {fmtDate(today, true)}. Painters never see this page or the targets on it.</p>
      </div>

      {saved && SAVED_TEXT[saved] && <Notice kind="ok">{SAVED_TEXT[saved]}</Notice>}
      {cancelled && <Notice kind="ok">Sign-up removed.</Notice>}
      {error && ERROR_TEXT[error] && <Notice kind="error">{ERROR_TEXT[error]}</Notice>}

      {/* ---- the numbers ---- */}
      <section className="rounded-2xl bg-slate-900 p-6 text-white">
        <h2 className="text-xl font-bold">Where we stand</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-sm uppercase tracking-wide text-slate-400">Hours finished</p>
            <p className="mt-1 text-3xl font-bold">{h(p.hoursFinished)}</p>
            <p className="text-sm text-slate-400">of {h(p.totalHours)} total</p>
          </div>
          <div>
            <p className="text-sm uppercase tracking-wide text-slate-400">Should be done by now</p>
            <p className="mt-1 text-3xl font-bold">{h(p.hoursDue)}</p>
            <p className="text-sm text-slate-400">target weeks already past</p>
          </div>
          <div>
            <p className="text-sm uppercase tracking-wide text-slate-400">{ahead ? "Ahead by" : "Behind by"}</p>
            <p className={`mt-1 text-3xl font-bold ${ahead ? "text-green-400" : "text-red-400"}`}>{h(Math.abs(p.difference))} hrs</p>
            <p className="text-sm text-slate-400">{p.difference === 0 ? "right on target" : ahead ? "keep it up" : "needs a push"}</p>
          </div>
          <div>
            <p className="text-sm uppercase tracking-wide text-slate-400">Complete</p>
            <p className="mt-1 text-3xl font-bold">{p.percent}%</p>
            <p className="text-sm text-slate-400">
              {p.roomsFinished} of {p.roomsTotal} rooms
            </p>
          </div>
        </div>
        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-700">
          <div className="h-full rounded-full bg-brand-400" style={{ width: `${p.percent}%` }} />
        </div>
        {p.actualHoursFinished > 0 && (
          <p className="mt-3 text-sm text-slate-300">
            Actual hours entered on finished rooms: {h(p.actualHoursFinished)} (estimated {h(p.hoursFinished)}).
          </p>
        )}
        {overdue.length > 0 && (
          <p className="mt-3 text-sm text-amber-200">
            Past target week and not finished: {overdue.map((r) => r.name).join(", ")}.
          </p>
        )}
      </section>

      {/* ---- sign-ups ---- */}
      <section id="signups">
        <h2 className="text-2xl font-bold text-slate-900">Who&rsquo;s coming</h2>
        <p className="mt-1 text-base text-slate-600">
          New sign-ups wait here until you tap <strong>Approve</strong>. Painters are told not to start until they see the OK. Tap a name to
          change it.
        </p>
        {pending.length > 0 && (
          <div className="mt-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
            <h3 className="text-lg font-bold text-amber-950">
              Waiting for your OK ({pending.length})
            </h3>
            <ul className="mt-2 divide-y divide-amber-200">
              {pending.map((s) => (
                <SignupRow key={s.id} s={s} today={today} />
              ))}
            </ul>
          </div>
        )}
        {approved.length === 0 && pending.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-white p-5 text-base text-slate-600 shadow-sm">No sign-ups yet.</p>
        ) : (
          approved.length > 0 && (
            <ul className="mt-3 divide-y divide-slate-200 rounded-2xl bg-white shadow-sm">
              {approved.map((s) => (
                <SignupRow key={s.id} s={s} today={today} />
              ))}
            </ul>
          )
        )}
      </section>

      {/* ---- rooms ---- */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-slate-900">Rooms</h2>
          <Link href="/paint/admin/room/new" className="rounded-xl bg-brand-500 px-5 py-3 text-base font-bold text-white hover:bg-brand-600">
            + Add a room
          </Link>
        </div>
        <p className="mt-1 text-base text-slate-600">In target-week order. Tap a room to change anything about it.</p>
        <ul className="mt-3 divide-y divide-slate-200 rounded-2xl bg-white shadow-sm">
          {byWeek.map((r) => {
            const late = r.status !== "finished" && r.targetWeek && weekHasEnded(r.targetWeek, today);
            return (
              <li key={r.id}>
                <Link href={`/paint/admin/room/${r.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50">
                  <div className="text-base">
                    <p className="font-bold text-slate-900">{r.name}</p>
                    <p className={`text-sm ${late ? "font-semibold text-red-700" : "text-slate-600"}`}>
                      {r.targetWeek ? fmtWeek(r.targetWeek) : "No target week"} · est. {h(r.estHours)} hrs
                      {r.actualHours !== null && ` · actual ${h(r.actualHours)} hrs`}
                      {late && " · past due"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <PriorityChip priority={r.priority} />
                    <StatusChip status={r.status} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ---- group days ---- */}
      <section id="group-days" className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">Group painting days</h2>
        <p className="mt-1 text-base text-slate-600">Optional. About one a month, around five helpers. Painters see upcoming ones at the top of their page.</p>
        {groupDays.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-200">
            {groupDays.map((g) => (
              <li key={g.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 text-base ${g.day < today ? "opacity-60" : ""}`}>
                <span>
                  <span className="font-bold text-slate-900">{fmtDate(g.day, true)}</span>
                  {g.timeText && <span className="text-slate-700"> · {g.timeText}</span>}
                  {g.note && <span className="text-slate-500"> · {g.note}</span>}
                </span>
                <form action={removeGroupDay}>
                  <input type="hidden" name="id" value={g.id} />
                  <SubmitButton look="quiet" pendingText="…" className="text-red-700">
                    Remove
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={addGroupDay} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="day" className={label}>
              Day
            </label>
            <input id="day" name="day" type="date" required className={field} />
          </div>
          <div>
            <label htmlFor="timeText" className={label}>
              Time <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input id="timeText" name="timeText" maxLength={60} placeholder="9 AM – 3 PM" className={field} />
          </div>
          <SubmitButton look="secondary" className="sm:mb-0">
            Add day
          </SubmitButton>
          <div className="sm:col-span-3">
            <label htmlFor="gnote" className={label}>
              Note <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input id="gnote" name="note" maxLength={300} placeholder="Lunch provided. We'll work on the main foyer." className={field} />
          </div>
        </form>
      </section>

      {/* ---- painter code ---- */}
      <section id="painter-code" className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">Painter code</h2>
        <p className="mt-1 text-base text-slate-600">
          {customCode
            ? "The painter code was changed here, so the one set in Vercel is no longer used."
            : "Painters are using the code set in Vercel (PAINT_PAINTER_CODE). You can replace it here any time."}{" "}
          Changing it signs nobody out, but the old code stops working for new sign-ins. The admin code can only be changed in Vercel.
        </p>
        <form action={changePainterCode} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="newcode" className={label}>
              New painter code
            </label>
            <input id="newcode" name="code" type="text" autoComplete="off" required minLength={4} maxLength={100} className={field} />
          </div>
          <div>
            <label htmlFor="again" className={label}>
              Type it again
            </label>
            <input id="again" name="again" type="text" autoComplete="off" required minLength={4} maxLength={100} className={field} />
          </div>
          <div className="sm:col-span-2">
            <SubmitButton look="secondary" confirm="Change the painter code? Anyone with the old code will need the new one.">
              Change painter code
            </SubmitButton>
          </div>
        </form>
      </section>
    </div>
  );
}

/** One sign-up line on the admin page: when, who, where, contact, and the buttons. */
function SignupRow({ s, today }: { s: Signup; today: string }) {
  const past = s.whenDate !== null && s.whenDate < today;
  const isApproved = s.approvedAt !== null;
  return (
    <li className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 ${past ? "opacity-60" : ""}`}>
      <div className="text-base">
        <p className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
          {s.whenDate ? `${fmtDate(s.whenDate, true)}${s.whenTime ? `, ${fmtTime(s.whenTime)}` : ""}` : "Day not set"}
          <ApprovalChip approved={isApproved} />
        </p>
        <p className="text-slate-700">
          <Link href={`/paint/room/${s.roomId}?edit=${s.id}#signup`} className="font-semibold text-brand-700 underline-offset-4 hover:underline">
            {s.name}
          </Link>{" "}
          · {s.roomName}
          {s.note && <span className="text-slate-500"> · {s.note}</span>}
        </p>
        {s.contact && <p className="text-slate-500">Reach: {s.contact}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <form action={approveSignup}>
          <input type="hidden" name="id" value={s.id} />
          <input type="hidden" name="approved" value={isApproved ? "0" : "1"} />
          {isApproved ? (
            <SubmitButton look="quiet" pendingText="…">
              Take back OK
            </SubmitButton>
          ) : (
            <SubmitButton pendingText="Approving…" className="!min-h-12 !px-5 !py-2 !text-base">
              Approve
            </SubmitButton>
          )}
        </form>
        <form action={cancelSignup}>
          <input type="hidden" name="id" value={s.id} />
          <input type="hidden" name="back" value="/paint/admin" />
          <SubmitButton look="quiet" pendingText="…" confirm={`Remove ${s.name}'s sign-up for ${s.roomName}?`} className="text-red-700">
            Remove
          </SubmitButton>
        </form>
      </div>
    </li>
  );
}
