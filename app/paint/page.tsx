import Link from "next/link";
import LoginForm from "@/components/paint/LoginForm";
import PainterNotes from "@/components/paint/PainterNotes";
import SubmitButton from "@/components/paint/SubmitButton";
import { ApprovalChip, ERROR_TEXT, Notice, PriorityChip, SAVED_TEXT, StatusChip } from "@/components/paint/ui";
import { logout } from "@/app/paint/actions";
import { codesConfigured, getDeviceId, getSession } from "@/lib/paint/auth";
import { computeProgress, dbConfigured, listGroupDays, listRooms, listSignups, listSignupsForDevice } from "@/lib/paint/db";
import { fmtDate, fmtTime } from "@/lib/paint/dates";
import type { Signup } from "@/lib/paint/types";

type Search = Promise<{ error?: string; saved?: string; cancelled?: string; next?: string }>;

function whenText(s: Signup): string {
  if (!s.whenDate) return "day to be decided";
  return `${fmtDate(s.whenDate)}${s.whenTime ? `, ${fmtTime(s.whenTime)}` : ""}`;
}

export default async function PaintPage({ searchParams }: { searchParams: Search }) {
  const { error, saved, cancelled } = await searchParams;

  if (!codesConfigured() || !dbConfigured()) {
    return (
      <div className="mx-auto max-w-md">
        <h1 className="text-3xl font-bold text-slate-900">Church painting</h1>
        <div className="mt-4">
          <Notice kind="error">
            {!dbConfigured()
              ? "The sign-up page isn't connected to its database yet."
              : "The painting codes haven't been set yet."}{" "}
            Steven: see the setup steps.
          </Notice>
        </div>
      </div>
    );
  }

  const session = await getSession();
  if (!session) return <LoginForm error={error} />;

  const [rooms, signups, groupDays, mine] = await Promise.all([
    listRooms(),
    listSignups(),
    listGroupDays(),
    listSignupsForDevice(await getDeviceId()),
  ]);
  const open = rooms.filter((r) => r.status !== "finished");
  const done = rooms.filter((r) => r.status === "finished");
  const byRoom = new Map<number, Signup[]>();
  for (const s of signups) byRoom.set(s.roomId, [...(byRoom.get(s.roomId) ?? []), s]);
  const progress = computeProgress(rooms);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Help paint the church</h1>
          <p className="mt-2 text-lg text-slate-700">
            Pick a room, tell us when you&rsquo;re coming, and mark it off when it&rsquo;s done. Thank you!
          </p>
        </div>
        <div className="flex items-center gap-3 text-base">
          {session.role === "admin" && (
            <Link href="/paint/admin" className="rounded-xl bg-slate-900 px-4 py-2 font-bold text-white">
              Admin
            </Link>
          )}
          <form action={logout}>
            <SubmitButton look="secondary" pendingText="…" className="!min-h-11 !px-4 !py-2 !text-base">
              Sign out
            </SubmitButton>
          </form>
        </div>
      </div>

      {saved && SAVED_TEXT[saved] && <Notice kind="ok">{SAVED_TEXT[saved]}</Notice>}
      {cancelled && <Notice kind="ok">Your sign-up has been cancelled.</Notice>}
      {error && ERROR_TEXT[error] && <Notice kind="error">{ERROR_TEXT[error]}</Notice>}

      <PainterNotes />

      {groupDays.length > 0 && (
        <section className="rounded-2xl border-2 border-brand-500/30 bg-white p-5">
          <h2 className="text-xl font-bold text-slate-900">Group painting days</h2>
          <p className="mt-1 text-base text-slate-600">Come paint with a crew — about five helpers each time.</p>
          <ul className="mt-3 space-y-2">
            {groupDays.map((g) => (
              <li key={g.id} className="rounded-xl bg-slate-50 px-4 py-3 text-base">
                <span className="font-bold text-slate-900">{fmtDate(g.day, true)}</span>
                {g.timeText && <span className="text-slate-700"> · {g.timeText}</span>}
                {g.note && <p className="mt-1 text-slate-600">{g.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {mine.length > 0 && (
        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">Your sign-ups</h2>
          <p className="mt-1 text-base text-slate-600">
            Please wait for &ldquo;Approved&rdquo; before you start. Pastor Steve checks each sign-up.
          </p>
          <ul className="mt-3 divide-y divide-slate-200">
            {mine.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="text-base">
                  <p className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                    {s.roomName} <ApprovalChip approved={s.approvedAt !== null} />
                  </p>
                  <p className="text-slate-700">
                    {s.name} · {whenText(s)}
                  </p>
                </div>
                <Link
                  href={`/paint/room/${s.roomId}?edit=${s.id}`}
                  className="rounded-xl border-2 border-slate-300 px-4 py-2 text-base font-bold text-slate-800"
                >
                  Change or cancel
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-2xl font-bold text-slate-900">Rooms that still need paint</h2>
        <p className="mt-1 text-base text-slate-600">
          Top priority first. More than one person can sign up for the same room.
        </p>
        <ul className="mt-4 space-y-4">
          {open.map((r) => {
            const who = byRoom.get(r.id) ?? [];
            return (
              <li key={r.id} className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-bold text-slate-900">{r.name}</h3>
                  <div className="flex flex-wrap gap-2">
                    <PriorityChip priority={r.priority} />
                    <StatusChip status={r.status} />
                  </div>
                </div>
                {r.notes && <p className="mt-2 text-base text-slate-700">{r.notes}</p>}
                {who.length > 0 && (
                  <p className="mt-2 text-base text-slate-600">
                    <span className="font-semibold text-slate-800">Coming:</span>{" "}
                    {who.map((s) => `${s.name} (${whenText(s)}${s.approvedAt ? "" : ", waiting for OK"})`).join(", ")}
                  </p>
                )}
                <Link
                  href={`/paint/room/${r.id}`}
                  className="mt-4 flex min-h-14 items-center justify-center rounded-xl bg-brand-500 px-6 py-3 text-lg font-bold text-white hover:bg-brand-600"
                >
                  Sign up or update this room →
                </Link>
              </li>
            );
          })}
          {open.length === 0 && (
            <li className="rounded-2xl bg-white p-5 text-lg text-slate-700 shadow-sm">Every room is finished. Praise the Lord!</li>
          )}
        </ul>
      </section>

      {done.length > 0 && (
        <details className="rounded-2xl bg-white p-5 shadow-sm">
          <summary className="cursor-pointer text-xl font-bold text-slate-900">
            Finished rooms ({progress.roomsFinished} of {progress.roomsTotal})
          </summary>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {done.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-green-50 px-4 py-2 text-base">
                <span className="font-semibold text-slate-900">{r.name}</span>
                <Link href={`/paint/room/${r.id}`} className="text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
                  change
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
