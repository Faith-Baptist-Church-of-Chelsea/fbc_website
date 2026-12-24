"use client";

import { useFormStatus } from "react-dom";

// Big, obvious button that greys out while the form is saving, so nobody
// taps twice or wonders whether it worked.
export default function SubmitButton({
  children,
  pendingText = "Saving…",
  look = "primary",
  className = "",
  confirm,
  ...rest
}: {
  children: React.ReactNode;
  pendingText?: string;
  look?: "primary" | "secondary" | "danger" | "quiet";
  className?: string;
  confirm?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">) {
  const { pending } = useFormStatus();
  const looks = {
    primary: "bg-brand-500 text-white hover:bg-brand-600",
    secondary: "border-2 border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
    danger: "border-2 border-red-200 bg-white text-red-700 hover:bg-red-50",
    quiet: "text-slate-600 underline-offset-4 hover:underline",
  };
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={confirm ? (e) => { if (!window.confirm(confirm)) e.preventDefault(); } : undefined}
      className={`${look === "quiet" ? "px-2 py-2" : "min-h-14 rounded-xl px-6 py-3 text-lg font-bold"} transition-colors disabled:opacity-60 ${looks[look]} ${className}`}
      {...rest}
    >
      {pending ? pendingText : children}
    </button>
  );
}
