// Shared shapes and labels for the painting sign-up page (/paint).
// Plain words everywhere: the people using this are volunteers on phones.

export const PRIORITIES = ["top", "high", "medium", "low", "very_low"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABEL: Record<Priority, string> = {
  top: "Top priority",
  high: "High priority",
  medium: "Medium priority",
  low: "Low priority",
  very_low: "Very low priority",
};
/** Sort order: top first. */
export const PRIORITY_RANK: Record<Priority, number> = { top: 1, high: 2, medium: 3, low: 4, very_low: 5 };

export const STATUSES = ["not_started", "first_coat", "finished"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  not_started: "Not started",
  first_coat: "First coat done",
  finished: "Finished",
};

export type Room = {
  id: number;
  name: string;
  priority: Priority;
  estHours: number;
  targetWeek: string | null; // YYYY-MM-DD, a Monday
  status: Status;
  actualHours: number | null;
  notes: string;
};

export type Signup = {
  id: number;
  roomId: number;
  roomName: string;
  name: string;
  whenDate: string | null; // YYYY-MM-DD
  whenTime: string; // "HH:MM" or ""
  note: string;
  contact: string; // phone or email, admin-only
  approvedAt: string | null; // set when the admin gives the OK
  deviceId: string;
  createdAt: string;
};

export type GroupDay = {
  id: number;
  day: string; // YYYY-MM-DD
  timeText: string;
  note: string;
};

export type Progress = {
  totalHours: number;
  hoursFinished: number;
  hoursDue: number;
  difference: number; // finished - due; positive = ahead
  percent: number; // 0-100, rounded
  roomsFinished: number;
  roomsTotal: number;
  actualHoursFinished: number; // sum of actual hours entered on finished rooms
};

export const isPriority = (v: unknown): v is Priority => PRIORITIES.includes(v as Priority);
export const isStatus = (v: unknown): v is Status => STATUSES.includes(v as Status);
