"use server";

// Every button on the painting page lands here. Each action re-checks the
// session cookie (these are reachable by direct POST, not only from the
// forms), validates the fields in plain terms, writes, then sends the
// person back to the page they were on — with ?error=... when something
// was wrong, so the page can say so in words.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { attemptLogin, endSession, getDeviceId, getSession, setPainterCode, startSession } from "@/lib/paint/auth";
import * as db from "@/lib/paint/db";
import { isYmd, mondayOf } from "@/lib/paint/dates";
import { isPriority, isStatus } from "@/lib/paint/types";
import { requestIp } from "@/lib/rate-limit";

const str = (fd: FormData, key: string, max = 500) => String(fd.get(key) ?? "").trim().slice(0, max);
const int = (fd: FormData, key: string) => {
  const n = Number(fd.get(key));
  return Number.isInteger(n) && n > 0 ? n : null;
};
const hours = (fd: FormData, key: string): number | null => {
  const raw = str(fd, key, 10);
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 10_000 ? Math.round(n * 10) / 10 : null;
};
const dateOrNull = (fd: FormData, key: string): string | null | false => {
  const raw = str(fd, key, 10);
  if (raw === "") return null;
  return isYmd(raw) ? raw : false;
};
const timeOrEmpty = (fd: FormData, key: string): string | false => {
  const raw = str(fd, key, 5);
  if (raw === "") return "";
  return /^\d{2}:\d{2}$/.test(raw) ? raw : false;
};

const refresh = () => {
  revalidatePath("/paint", "layout");
};

async function requireSession() {
  const s = await getSession();
  if (!s) redirect("/paint?error=signed_out");
  return s;
}
async function requireAdmin() {
  const s = await requireSession();
  if (s.role !== "admin") redirect("/paint?error=admin_only");
  return s;
}

// ---- signing in and out --------------------------------------------------

export async function login(fd: FormData) {
  const code = str(fd, "code", 100);
  const next = str(fd, "next", 200);
  const ip = requestIp(await headers());
  const result = await attemptLogin(code, ip);
  if (!result.ok) redirect(`/paint?error=${result.reason}`);
  await startSession(result.role);
  refresh();
  redirect(next.startsWith("/paint") ? next : result.role === "admin" ? "/paint/admin" : "/paint");
}

export async function logout() {
  await endSession();
  refresh();
  redirect("/paint");
}

// ---- painters ------------------------------------------------------------

export async function saveSignup(fd: FormData) {
  const session = await requireSession();
  const roomId = int(fd, "roomId");
  if (!roomId) redirect("/paint?error=missing_room");
  const back = `/paint/room/${roomId}`;
  const id = int(fd, "id"); // editing an existing sign-up
  const name = str(fd, "name", 60);
  const whenDate = dateOrNull(fd, "whenDate");
  const whenTime = timeOrEmpty(fd, "whenTime");
  const note = str(fd, "note", 500);
  const contact = str(fd, "contact", 120);
  if (!name) redirect(`${back}?${id ? `edit=${id}&` : ""}error=name`);
  if (whenDate === false || whenTime === false) redirect(`${back}?${id ? `edit=${id}&` : ""}error=date`);
  const input = { roomId, name, whenDate, whenTime, note, contact };

  if (id) {
    const existing = await db.getSignup(id);
    if (!existing) redirect(`${back}?error=gone`);
    if (session.role !== "admin" && existing.deviceId !== (await getDeviceId())) redirect(`${back}?error=not_yours`);
    await db.updateSignup(id, input, session.role === "admin");
  } else {
    await db.createSignup(input, await getDeviceId());
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function cancelSignup(fd: FormData) {
  const session = await requireSession();
  const id = int(fd, "id");
  if (!id) redirect("/paint");
  const existing = await db.getSignup(id);
  if (!existing) redirect("/paint?error=gone");
  const back = str(fd, "back", 200) || `/paint/room/${existing.roomId}`;
  if (session.role !== "admin" && existing.deviceId !== (await getDeviceId())) redirect(`${back}?error=not_yours`);
  await db.deleteSignup(id);
  refresh();
  redirect(`${back.startsWith("/paint") ? back : "/paint"}${back.includes("?") ? "&" : "?"}cancelled=1`);
}

export async function markRoom(fd: FormData) {
  await requireSession();
  const roomId = int(fd, "roomId");
  const status = str(fd, "status", 20);
  if (!roomId || !isStatus(status)) redirect("/paint?error=bad_status");
  await db.setRoomStatus(roomId, status);
  refresh();
  redirect(`/paint/room/${roomId}?marked=1`);
}

// ---- admin ---------------------------------------------------------------

/** Give (or take back) the OK on a sign-up. */
export async function approveSignup(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const approved = str(fd, "approved", 5) !== "0";
  if (id) await db.setSignupApproved(id, approved);
  refresh();
  redirect(`/paint/admin?saved=${approved ? "approved" : "unapproved"}#signups`);
}

export async function saveRoom(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const back = id ? `/paint/admin/room/${id}` : "/paint/admin/room/new";
  const name = str(fd, "name", 80);
  const priority = str(fd, "priority", 20);
  const estHours = hours(fd, "estHours");
  const targetWeek = dateOrNull(fd, "targetWeek");
  const status = str(fd, "status", 20);
  const actualHours = hours(fd, "actualHours");
  const notes = str(fd, "notes", 500);
  if (!name) redirect(`${back}?error=name`);
  if (!isPriority(priority) || !isStatus(status)) redirect(`${back}?error=choice`);
  if (estHours === null) redirect(`${back}?error=hours`);
  if (targetWeek === false) redirect(`${back}?error=date`);
  if (str(fd, "actualHours", 10) !== "" && actualHours === null) redirect(`${back}?error=hours`);
  const input = {
    name,
    priority,
    estHours,
    targetWeek: targetWeek ? mondayOf(targetWeek) : null, // any day in the week → its Monday
    status,
    actualHours,
    notes,
  };
  if (id) await db.updateRoom(id, input);
  else await db.createRoom(input);
  refresh();
  redirect("/paint/admin?saved=room");
}

export async function removeRoom(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  if (id) await db.deleteRoom(id);
  refresh();
  redirect("/paint/admin?saved=removed");
}

export async function addGroupDay(fd: FormData) {
  await requireAdmin();
  const day = dateOrNull(fd, "day");
  if (!day) redirect("/paint/admin?error=date#group-days");
  await db.createGroupDay(day, str(fd, "timeText", 60), str(fd, "note", 300));
  refresh();
  redirect("/paint/admin?saved=day#group-days");
}

export async function removeGroupDay(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  if (id) await db.deleteGroupDay(id);
  refresh();
  redirect("/paint/admin?saved=removed#group-days");
}

export async function changePainterCode(fd: FormData) {
  await requireAdmin();
  const code = str(fd, "code", 100);
  const again = str(fd, "again", 100);
  if (code.length < 4) redirect("/paint/admin?error=code_short#painter-code");
  if (code !== again) redirect("/paint/admin?error=code_match#painter-code");
  if (code === process.env.PAINT_ADMIN_CODE) redirect("/paint/admin?error=code_same#painter-code");
  await setPainterCode(code);
  refresh();
  redirect("/paint/admin?saved=code#painter-code");
}
