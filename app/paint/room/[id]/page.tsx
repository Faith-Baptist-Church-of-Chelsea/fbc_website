import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LoginForm from "@/components/paint/LoginForm";
import SubmitButton from "@/components/paint/SubmitButton";
import { ApprovalChip, BackLink, ERROR_TEXT, Notice, PriorityChip, SAVED_TEXT, StatusChip, field, label } from "@/components/paint/ui";
import { cancelSignup, markRoom, saveSignup } from "@/app/paint/actions";
import { codesConfigured, getDeviceId, getSession } from "@/lib/paint/auth";
import { dbConfigured, getRoom, getSignup, listSignupsForRoom } from "@/lib/paint/db";
import { fmtDate, fmtTime } from "@/lib/paint/dates";
import { STATUSES, STATUS_LABEL } from "@/lib/paint/types";

export const metadata: Metadata = { title: "Room" };

type Params = Promise<{ id: string }>;
type Search = Promise<{ edit?: string; error?: string; saved?: string; marked?: string }>;

// One room: who's coming, the sign-up form (new or editing one of yours),
// and the three status buttons.
export default async function RoomPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id: rawId } = await params;
  const { edit, error, saved, marked } = await searchParams;
  const id = Number(rawId);
  if (!Number.isInteger(id)) notFound();
  if (!codesConfigured() || !dbConfigured()) notFound();

  const session = await getSession();
  if (!session) return <LoginForm error={error} next={`/paint/room/${id}`} />;

  const room = await getRoom(id);
  if (!room) notFound();
  const [signups, deviceId] = await Promise.all([listSignupsForRoom(id), getDeviceId()]);
  const canEdit = (deviceOf: string) => session.role === "admin" || (deviceId !== "" && deviceOf === deviceId);
  const editing = edit ? await getSignup(Number(edit)) : null;
  const editingMine = editing && editing.roomId === id && canEdit(editing.deviceId) ? editing : null;

  return (
    <div className="space-y-8">
      <BackLink href="/paint">All rooms</BackLink>

      <div>
        <div className="flex flex-wrap gap-2">
          <PriorityChip priority={room.priority} />
          <StatusChip status={room.status} />
        </div>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">{room.name}</h1>
        {room.notes && <p className="mt-2 text-lg text-slate-700">{room.notes}</p>}
      </div>

      {saved && SAVED_TEXT[saved] && (
        <Notice kind="ok">
          {SAVED_TEXT[saved]} Pastor Steve will look it over. Please wait for the &ldquo;Approved&rdquo; mark here before you start.
        </Notice>
      )}
      {marked && <Notice kind="ok">Room marked &ldquo;{STATUS_LABEL[room.status]}&rdquo;. Thank you!</Notice>}
      {error && ERROR_TEXT[error] && <Notice kind="error">{ERROR_TEXT[error]}</Notice>}

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">Who&rsquo;s coming</h2>
        {signups.length === 0 ? (
          <p className="mt-2 text-base text-slate-600">Nobody yet — you could be the first.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200">
            {signups.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-base">
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                    {s.name} <ApprovalChip approved={s.approvedAt !== null} />
                  </p>
                  <p className="text-slate-700">
                    {s.whenDate ? `${fmtDate(s.whenDate, true)}${s.whenTime ? `, ${fmtTime(s.whenTime)}` : ""}` : "Day to be decided"}
                  </p>
                  {s.note && <p className="text-slate-600">{s.note}</p>}
                  {session.role === "admin" && s.contact && <p className="text-slate-500">Reach: {s.contact}</p>}
                </div>
                {canEdit(s.deviceId) && (
                  <a href={`/paint/room/${id}?edit=${s.id}#signup`} className="font-semibold text-brand-700 underline-offset-4 hover:underline">
                    Change
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="signup" className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">{editingMine ? "Change this sign-up" : "Sign up for this room"}</h2>
        <p className="mt-1 text-base text-slate-600">
          Any day or evening works. If you don&rsquo;t know when yet, leave the day blank and tell us later. Pastor Steve approves each
          sign-up before you start, so you&rsquo;ll see &ldquo;Approved&rdquo; here once it&rsquo;s a go.
        </p>
        <form action={saveSignup} className="mt-4 space-y-4">
          <input type="hidden" name="roomId" value={room.id} />
          {editingMine && <input type="hidden" name="id" value={editingMine.id} />}
          <div>
            <label htmlFor="name" className={label}>
              Your name
            </label>
            <input id="name" name="name" required maxLength={60} defaultValue={editingMine?.name ?? ""} className={field} autoComplete="name" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="whenDate" className={label}>
                Day you&rsquo;ll come <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <input id="whenDate" name="whenDate" type="date" defaultValue={editingMine?.whenDate ?? ""} className={field} />
            </div>
            <div>
              <label htmlFor="whenTime" className={label}>
                Time <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <input id="whenTime" name="whenTime" type="time" defaultValue={editingMine?.whenTime ?? ""} className={field} />
            </div>
          </div>
          <div>
            <label htmlFor="contact" className={label}>
              Phone or email <span className="font-normal text-slate-500">(optional, only Pastor Steve sees it)</span>
            </label>
            <input id="contact" name="contact" maxLength={120} defaultValue={editingMine?.contact ?? ""} className={field} autoComplete="tel" placeholder="So he can reach you about your sign-up" />
          </div>
          <div>
            <label htmlFor="note" className={label}>
              Note <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea id="note" name="note" rows={2} maxLength={500} defaultValue={editingMine?.note ?? ""} className={field} placeholder="e.g. Bringing two friends. Can do evenings only." />
          </div>
          <div className="flex flex-wrap gap-3">
            <SubmitButton className="flex-1">{editingMine ? "Save changes" : "Sign me up"}</SubmitButton>
            {editingMine && (
              <a href={`/paint/room/${id}`} className="flex min-h-14 items-center rounded-xl border-2 border-slate-300 px-6 text-lg font-bold text-slate-800">
                Never mind
              </a>
            )}
          </div>
        </form>
        {editingMine && (
          <form action={cancelSignup} className="mt-6 border-t border-slate-200 pt-4">
            <input type="hidden" name="id" value={editingMine.id} />
            <input type="hidden" name="back" value={session.role === "admin" ? "/paint/admin" : "/paint"} />
            <SubmitButton look="danger" pendingText="Cancelling…" confirm={`Cancel ${editingMine.name}'s sign-up for ${room.name}?`}>
              Cancel this sign-up
            </SubmitButton>
          </form>
        )}
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">How far along is this room?</h2>
        <p className="mt-1 text-base text-slate-600">Tap the one that&rsquo;s true. Remember: two full coats, cut in and rolled.</p>
        <form action={markRoom} className="mt-4 grid gap-3">
          <input type="hidden" name="roomId" value={room.id} />
          {STATUSES.map((s) => (
            <SubmitButton
              key={s}
              name="status"
              value={s}
              look={room.status === s ? "primary" : "secondary"}
              pendingText="Saving…"
              aria-pressed={room.status === s}
            >
              {room.status === s ? "✓ " : ""}
              {STATUS_LABEL[s]}
            </SubmitButton>
          ))}
        </form>
      </section>
    </div>
  );
}
