import Link from "next/link";
import { PRIORITY_LABEL, STATUS_LABEL, type Priority, type Status } from "@/lib/paint/types";

// Small shared pieces for the painting pages: status chips, notices,
// field styling. Everything is sized for thumbs.

export const field =
  "mt-1 block w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 focus:border-brand-500 focus:outline-none";
export const label = "block text-base font-semibold text-slate-800";

export function StatusChip({ status }: { status: Status }) {
  const look = {
    not_started: "bg-slate-100 text-slate-700",
    first_coat: "bg-amber-100 text-amber-900",
    finished: "bg-green-100 text-green-900",
  }[status];
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${look}`}>{STATUS_LABEL[status]}</span>;
}

export function PriorityChip({ priority }: { priority: Priority }) {
  const look =
    priority === "top" ? "bg-red-100 text-red-900" : priority === "high" ? "bg-orange-100 text-orange-900" : "bg-slate-100 text-slate-600";
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${look}`}>{PRIORITY_LABEL[priority]}</span>;
}

/** Green "saved" or red "something's wrong" box, from ?saved= / ?error= in the address. */
export function Notice({ kind, children }: { kind: "ok" | "error"; children: React.ReactNode }) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-xl border-2 px-4 py-3 text-base font-semibold ${
        kind === "ok" ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-900"
      }`}
    >
      {children}
    </p>
  );
}

export const ERROR_TEXT: Record<string, string> = {
  wrong: "That code isn't right. Check it and try again.",
  slow_down: "Too many wrong tries. Please wait 15 minutes and try again.",
  not_set_up: "The sign-up page isn't set up yet. Please tell Steven.",
  signed_out: "Please enter the code again.",
  admin_only: "That part is for the admin.",
  name: "Please type your name.",
  date: "That date or time doesn't look right. Leave it blank if you're not sure yet.",
  hours: "Hours should be a number, like 12 or 7.5.",
  choice: "Please pick a priority and a status.",
  gone: "That sign-up isn't there any more — someone may have cancelled it.",
  not_yours: "That sign-up was made on a different phone. Ask Steven to change it.",
  missing_room: "Please pick a room first.",
  bad_status: "Please pick one of the three choices.",
  code_short: "The painter code needs at least 4 characters.",
  code_match: "The two codes didn't match. Type the same code in both boxes.",
  code_same: "The painter code can't be the same as the admin code.",
};

export const SAVED_TEXT: Record<string, string> = {
  "1": "Saved. Thank you!",
  room: "Room saved.",
  removed: "Removed.",
  day: "Group day added.",
  approved: "Approved. The painter will see the OK on their sign-up.",
  unapproved: "Approval taken back. The painter will see it is waiting again.",
  code: "The painter code has been changed. Everyone with the old code will need the new one next time they open the page.",
};

/** "Approved" or "Waiting for OK" — shown next to every sign-up. */
export function ApprovalChip({ approved }: { approved: boolean }) {
  return approved ? (
    <span className="inline-block rounded-full bg-green-100 px-3 py-1 text-sm font-bold text-green-900">✓ Approved</span>
  ) : (
    <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900">Waiting for OK</span>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-block py-2 text-base font-semibold text-brand-700 underline-offset-4 hover:underline">
      ← {children}
    </Link>
  );
}
