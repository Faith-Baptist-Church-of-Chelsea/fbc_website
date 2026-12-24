import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import SubmitButton from "@/components/paint/SubmitButton";
import { BackLink, ERROR_TEXT, Notice, field, label } from "@/components/paint/ui";
import { removeRoom, saveRoom } from "@/app/paint/actions";
import { codesConfigured, getSession } from "@/lib/paint/auth";
import { dbConfigured, getRoom, listSignupsForRoom } from "@/lib/paint/db";
import { fmtDate } from "@/lib/paint/dates";
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from "@/lib/paint/types";

export const metadata: Metadata = { title: "Edit room" };

type Params = Promise<{ id: string }>;
type Search = Promise<{ error?: string }>;

// Add or edit one room: name, priority, estimated hours, target week,
// status, actual hours, note shown to painters. Admin only.
export default async function AdminRoomPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id: rawId } = await params;
  const { error } = await searchParams;
  if (!codesConfigured() || !dbConfigured()) redirect("/paint");
  const session = await getSession();
  if (!session) redirect("/paint?next=/paint/admin");
  if (session.role !== "admin") redirect("/paint?error=admin_only");

  const isNew = rawId === "new";
  const id = Number(rawId);
  if (!isNew && !Number.isInteger(id)) notFound();
  const room = isNew ? null : await getRoom(id);
  if (!isNew && !room) notFound();
  const signups = room ? await listSignupsForRoom(room.id) : [];

  return (
    <div className="space-y-8">
      <BackLink href="/paint/admin">Admin</BackLink>
      <h1 className="text-3xl font-bold text-slate-900">{room ? room.name : "Add a room"}</h1>
      {error && ERROR_TEXT[error] && <Notice kind="error">{ERROR_TEXT[error]}</Notice>}

      <form action={saveRoom} className="space-y-5 rounded-2xl bg-white p-5 shadow-sm">
        {room && <input type="hidden" name="id" value={room.id} />}
        <div>
          <label htmlFor="name" className={label}>
            Room name
          </label>
          <input id="name" name="name" required maxLength={80} defaultValue={room?.name ?? ""} className={field} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="priority" className={label}>
              Priority
            </label>
            <select id="priority" name="priority" defaultValue={room?.priority ?? "medium"} className={field}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="status" className={label}>
              Status
            </label>
            <select id="status" name="status" defaultValue={room?.status ?? "not_started"} className={field}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="estHours" className={label}>
              Estimated hours
            </label>
            <input id="estHours" name="estHours" type="number" inputMode="decimal" step="0.5" min="0" required defaultValue={room?.estHours ?? ""} className={field} />
          </div>
          <div>
            <label htmlFor="actualHours" className={label}>
              Actual hours <span className="font-normal text-slate-500">(fill in when finished)</span>
            </label>
            <input id="actualHours" name="actualHours" type="number" inputMode="decimal" step="0.5" min="0" defaultValue={room?.actualHours ?? ""} className={field} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="targetWeek" className={label}>
              Target week <span className="font-normal text-slate-500">(pick any day in the week; it is saved as that week&rsquo;s Monday)</span>
            </label>
            <input id="targetWeek" name="targetWeek" type="date" defaultValue={room?.targetWeek ?? ""} className={field} />
            <p className="mt-1 text-sm text-slate-500">
              Weeks run Monday to Sunday. Once the Sunday has passed, this room&rsquo;s hours count as &ldquo;should be done by now.&rdquo; Leave blank for no target.
            </p>
          </div>
        </div>
        <div>
          <label htmlFor="notes" className={label}>
            Note shown to painters <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea id="notes" name="notes" rows={2} maxLength={500} defaultValue={room?.notes ?? ""} placeholder="e.g. Start on a Monday. Ladder is in the closet." className={field} />
        </div>
        <SubmitButton className="w-full sm:w-auto">{room ? "Save room" : "Add room"}</SubmitButton>
      </form>

      {room && (
        <>
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Sign-ups for this room</h2>
            {signups.length === 0 ? (
              <p className="mt-2 text-base text-slate-600">None yet.</p>
            ) : (
              <ul className="mt-2 list-disc pl-5 text-base text-slate-700">
                {signups.map((s) => (
                  <li key={s.id}>
                    {s.name} — {s.whenDate ? fmtDate(s.whenDate, true) : "day not set"}
                    {s.whenTime && `, ${s.whenTime}`}
                    {s.note && ` · ${s.note}`}
                    {s.contact && ` · ${s.contact}`}
                    {s.approvedAt ? " · approved" : " · waiting for OK"}
                  </li>
                ))}
              </ul>
            )}
            <a href={`/paint/room/${room.id}`} className="mt-3 inline-block font-semibold text-brand-700 underline-offset-4 hover:underline">
              Open the painter view of this room →
            </a>
          </section>
          <form action={removeRoom} className="rounded-2xl border-2 border-red-100 bg-white p-5">
            <input type="hidden" name="id" value={room.id} />
            <h2 className="text-xl font-bold text-slate-900">Remove this room</h2>
            <p className="mt-1 text-base text-slate-600">Removes the room and any sign-ups for it. This can&rsquo;t be undone.</p>
            <div className="mt-3">
              <SubmitButton look="danger" pendingText="Removing…" confirm={`Remove "${room.name}" and its ${signups.length} sign-up(s)? This can't be undone.`}>
                Remove room
              </SubmitButton>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
