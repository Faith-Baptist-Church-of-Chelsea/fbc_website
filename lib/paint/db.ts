// Database layer for the painting sign-up page. Postgres (Neon, through
// the Vercel integration) — a real shared store, because the sign-ups are
// made by many people on many phones and must all see the same list.
//
// The tables are created on first use and the starting room list is
// loaded once, so setting up a fresh database is: connect it, open /paint.
import "server-only";
import { Pool } from "pg";
import { SEED_ROOMS } from "@/lib/paint/seed";
import { PRIORITY_RANK, type GroupDay, type Priority, type Progress, type Room, type Signup, type Status } from "@/lib/paint/types";
import { weekHasEnded } from "@/lib/paint/dates";

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

export const dbConfigured = (): boolean => Boolean(url);

let pool: Pool | null = null;
function getPool(): Pool {
  if (!url) throw new Error("DATABASE_URL is not set");
  if (!pool) {
    const local = /localhost|127\.0\.0\.1/.test(url);
    pool = new Pool({ connectionString: url, max: 3, ssl: local ? undefined : { rejectUnauthorized: true } });
  }
  return pool;
}

type Row = Record<string, unknown>;
async function q<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  await ready();
  const res = await getPool().query(text, params);
  return res.rows as T[];
}

let readyPromise: Promise<void> | null = null;
/** Create the tables if needed and load the starting rooms once. */
function ready(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      const p = getPool();
      await p.query(`
        CREATE TABLE IF NOT EXISTS paint_rooms (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          priority TEXT NOT NULL DEFAULT 'medium',
          est_hours NUMERIC(7,1) NOT NULL DEFAULT 0,
          target_week DATE,
          status TEXT NOT NULL DEFAULT 'not_started',
          actual_hours NUMERIC(7,1),
          notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS paint_signups (
          id SERIAL PRIMARY KEY,
          room_id INTEGER NOT NULL REFERENCES paint_rooms(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          when_date DATE,
          when_time TEXT NOT NULL DEFAULT '',
          note TEXT NOT NULL DEFAULT '',
          device_id TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS paint_group_days (
          id SERIAL PRIMARY KEY,
          day DATE NOT NULL,
          time_text TEXT NOT NULL DEFAULT '',
          note TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS paint_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS paint_attempts (
          id SERIAL PRIMARY KEY,
          ip TEXT NOT NULL,
          at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS paint_attempts_at ON paint_attempts (at);
        -- Added after launch: admin approval and a way to reach the painter.
        ALTER TABLE paint_signups ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
        ALTER TABLE paint_signups ADD COLUMN IF NOT EXISTS contact TEXT NOT NULL DEFAULT '';
      `);
      const seeded = await p.query("SELECT 1 FROM paint_settings WHERE key = 'seeded'");
      if (seeded.rowCount === 0) {
        const count = await p.query("SELECT count(*)::int AS n FROM paint_rooms");
        if (count.rows[0].n === 0) {
          for (const r of SEED_ROOMS) {
            await p.query(
              "INSERT INTO paint_rooms (name, priority, est_hours, target_week) VALUES ($1, $2, $3, $4)",
              [r.name, r.priority, r.estHours, r.targetWeek]
            );
          }
        }
        await p.query("INSERT INTO paint_settings (key, value) VALUES ('seeded', '1') ON CONFLICT DO NOTHING");
      }
    })().catch((err) => {
      readyPromise = null; // try again next request
      throw err;
    });
  }
  return readyPromise;
}

// ---- rows → objects -------------------------------------------------------

const ymd = (v: unknown): string | null => {
  if (!v) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).slice(0, 10);
};
const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));

function toRoom(r: Row): Room {
  return {
    id: r.id as number,
    name: r.name as string,
    priority: r.priority as Priority,
    estHours: num(r.est_hours),
    targetWeek: ymd(r.target_week),
    status: r.status as Status,
    actualHours: r.actual_hours === null ? null : num(r.actual_hours),
    notes: (r.notes as string) ?? "",
  };
}

function toSignup(r: Row): Signup {
  return {
    id: r.id as number,
    roomId: r.room_id as number,
    roomName: (r.room_name as string) ?? "",
    name: r.name as string,
    whenDate: ymd(r.when_date),
    whenTime: (r.when_time as string) ?? "",
    note: (r.note as string) ?? "",
    contact: (r.contact as string) ?? "",
    approvedAt: r.approved_at instanceof Date ? r.approved_at.toISOString() : r.approved_at ? String(r.approved_at) : null,
    deviceId: (r.device_id as string) ?? "",
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  };
}

function toGroupDay(r: Row): GroupDay {
  return { id: r.id as number, day: ymd(r.day)!, timeText: (r.time_text as string) ?? "", note: (r.note as string) ?? "" };
}

// Postgres needs DATE columns typed when the parameter may be null.
const SIGNUP_SELECT =
  "SELECT s.*, r.name AS room_name FROM paint_signups s JOIN paint_rooms r ON r.id = s.room_id";

// ---- rooms ---------------------------------------------------------------

/** Every room, top priority first, then earliest target week, then name. */
export async function listRooms(): Promise<Room[]> {
  const rows = await q("SELECT * FROM paint_rooms");
  return rows.map(toRoom).sort(
    (a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      (a.targetWeek ?? "9999").localeCompare(b.targetWeek ?? "9999") ||
      a.name.localeCompare(b.name)
  );
}

export async function getRoom(id: number): Promise<Room | null> {
  const rows = await q("SELECT * FROM paint_rooms WHERE id = $1", [id]);
  return rows[0] ? toRoom(rows[0]) : null;
}

export type RoomInput = {
  name: string;
  priority: Priority;
  estHours: number;
  targetWeek: string | null;
  status: Status;
  actualHours: number | null;
  notes: string;
};

export async function createRoom(input: RoomInput): Promise<number> {
  const rows = await q<{ id: number }>(
    `INSERT INTO paint_rooms (name, priority, est_hours, target_week, status, actual_hours, notes)
     VALUES ($1, $2, $3, $4::date, $5, $6, $7) RETURNING id`,
    [input.name, input.priority, input.estHours, input.targetWeek, input.status, input.actualHours, input.notes]
  );
  return rows[0].id;
}

export async function updateRoom(id: number, input: RoomInput): Promise<void> {
  await q(
    `UPDATE paint_rooms SET name = $2, priority = $3, est_hours = $4, target_week = $5::date, status = $6,
       actual_hours = $7, notes = $8, updated_at = now() WHERE id = $1`,
    [id, input.name, input.priority, input.estHours, input.targetWeek, input.status, input.actualHours, input.notes]
  );
}

export async function setRoomStatus(id: number, status: Status): Promise<void> {
  await q("UPDATE paint_rooms SET status = $2, updated_at = now() WHERE id = $1", [id, status]);
}

export async function deleteRoom(id: number): Promise<void> {
  await q("DELETE FROM paint_rooms WHERE id = $1", [id]);
}

// ---- sign-ups ------------------------------------------------------------

/** All sign-ups, soonest first (undated ones last). */
export async function listSignups(): Promise<Signup[]> {
  const rows = await q(`${SIGNUP_SELECT} ORDER BY s.when_date NULLS LAST, s.when_time, s.created_at`);
  return rows.map(toSignup);
}

export async function listSignupsForRoom(roomId: number): Promise<Signup[]> {
  const rows = await q(`${SIGNUP_SELECT} WHERE s.room_id = $1 ORDER BY s.when_date NULLS LAST, s.when_time, s.created_at`, [
    roomId,
  ]);
  return rows.map(toSignup);
}

export async function listSignupsForDevice(deviceId: string): Promise<Signup[]> {
  if (!deviceId) return [];
  const rows = await q(`${SIGNUP_SELECT} WHERE s.device_id = $1 ORDER BY s.when_date NULLS LAST, s.when_time, s.created_at`, [
    deviceId,
  ]);
  return rows.map(toSignup);
}

export async function getSignup(id: number): Promise<Signup | null> {
  const rows = await q(`${SIGNUP_SELECT} WHERE s.id = $1`, [id]);
  return rows[0] ? toSignup(rows[0]) : null;
}

export type SignupInput = {
  roomId: number;
  name: string;
  whenDate: string | null;
  whenTime: string;
  note: string;
  contact: string;
};

export async function createSignup(input: SignupInput, deviceId: string): Promise<number> {
  const rows = await q<{ id: number }>(
    `INSERT INTO paint_signups (room_id, name, when_date, when_time, note, contact, device_id)
     VALUES ($1, $2, $3::date, $4, $5, $6, $7) RETURNING id`,
    [input.roomId, input.name, input.whenDate, input.whenTime, input.note, input.contact, deviceId]
  );
  return rows[0].id;
}

/** Edit a sign-up. A painter's edit clears the approval (the admin should look again); an admin's keeps it. */
export async function updateSignup(id: number, input: SignupInput, keepApproval: boolean): Promise<void> {
  await q(
    `UPDATE paint_signups SET room_id = $2, name = $3, when_date = $4::date, when_time = $5, note = $6, contact = $7,
       approved_at = CASE WHEN $8 THEN approved_at ELSE NULL END, updated_at = now()
     WHERE id = $1`,
    [id, input.roomId, input.name, input.whenDate, input.whenTime, input.note, input.contact, keepApproval]
  );
}

export async function setSignupApproved(id: number, approved: boolean): Promise<void> {
  await q("UPDATE paint_signups SET approved_at = CASE WHEN $2 THEN now() ELSE NULL END, updated_at = now() WHERE id = $1", [
    id,
    approved,
  ]);
}

export async function deleteSignup(id: number): Promise<void> {
  await q("DELETE FROM paint_signups WHERE id = $1", [id]);
}

// ---- group days ----------------------------------------------------------

/** Group painting days from today on, soonest first. */
export async function listGroupDays(includePast = false): Promise<GroupDay[]> {
  const rows = includePast
    ? await q("SELECT * FROM paint_group_days ORDER BY day")
    : await q("SELECT * FROM paint_group_days WHERE day >= (now() AT TIME ZONE 'America/Detroit')::date ORDER BY day");
  return rows.map(toGroupDay);
}

export async function createGroupDay(day: string, timeText: string, note: string): Promise<void> {
  await q("INSERT INTO paint_group_days (day, time_text, note) VALUES ($1::date, $2, $3)", [day, timeText, note]);
}

export async function deleteGroupDay(id: number): Promise<void> {
  await q("DELETE FROM paint_group_days WHERE id = $1", [id]);
}

// ---- settings ------------------------------------------------------------

export async function getSetting(key: string): Promise<string | null> {
  const rows = await q<{ value: string }>("SELECT value FROM paint_settings WHERE key = $1", [key]);
  return rows[0]?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await q(
    "INSERT INTO paint_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()",
    [key, value]
  );
}

// ---- wrong-code attempts -------------------------------------------------

/** How many wrong codes this address (and everyone) has entered lately. */
export async function recentFailures(ip: string): Promise<{ ip: number; all: number }> {
  const rows = await q<{ ip_n: number; all_n: number }>(
    `SELECT count(*) FILTER (WHERE ip = $1 AND at > now() - interval '15 minutes')::int AS ip_n,
            count(*) FILTER (WHERE at > now() - interval '1 hour')::int AS all_n
     FROM paint_attempts`,
    [ip]
  );
  return { ip: rows[0]?.ip_n ?? 0, all: rows[0]?.all_n ?? 0 };
}

export async function recordFailure(ip: string): Promise<void> {
  await q("INSERT INTO paint_attempts (ip) VALUES ($1)", [ip]);
  // Keep the table small; one day of history is plenty.
  if (Math.random() < 0.1) await q("DELETE FROM paint_attempts WHERE at < now() - interval '1 day'");
}

// ---- tracking ------------------------------------------------------------

/** Ahead-or-behind numbers from the room list. */
export function computeProgress(rooms: Room[], today?: string): Progress {
  const totalHours = rooms.reduce((s, r) => s + r.estHours, 0);
  const finished = rooms.filter((r) => r.status === "finished");
  const hoursFinished = finished.reduce((s, r) => s + r.estHours, 0);
  const hoursDue = rooms
    .filter((r) => r.targetWeek && weekHasEnded(r.targetWeek, today))
    .reduce((s, r) => s + r.estHours, 0);
  return {
    totalHours,
    hoursFinished,
    hoursDue,
    difference: hoursFinished - hoursDue,
    percent: totalHours > 0 ? Math.round((hoursFinished / totalHours) * 100) : 0,
    roomsFinished: finished.length,
    roomsTotal: rooms.length,
    actualHoursFinished: finished.reduce((s, r) => s + (r.actualHours ?? 0), 0),
  };
}
