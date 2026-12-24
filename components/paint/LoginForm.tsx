import { login } from "@/app/paint/actions";
import SubmitButton from "@/components/paint/SubmitButton";
import { ERROR_TEXT, Notice, field, label } from "@/components/paint/ui";

// The code box. One code for painters, another for the admin — the same
// box takes either and the server works out which it was.
export default function LoginForm({ error, next }: { error?: string; next?: string }) {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold text-slate-900">Help paint the church</h1>
      <p className="mt-3 text-lg text-slate-700">
        Enter the painting code you were given to see the rooms and sign up for a time.
      </p>
      {error && ERROR_TEXT[error] && (
        <div className="mt-4">
          <Notice kind="error">{ERROR_TEXT[error]}</Notice>
        </div>
      )}
      <form action={login} className="mt-6 space-y-4">
        {next && <input type="hidden" name="next" value={next} />}
        <div>
          <label htmlFor="code" className={label}>
            Painting code
          </label>
          <input
            id="code"
            name="code"
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            required
            className={field}
          />
        </div>
        <SubmitButton pendingText="Checking…" className="w-full">
          Continue
        </SubmitButton>
      </form>
      <p className="mt-6 text-base text-slate-600">Don&rsquo;t have the code? Ask Pastor Steve.</p>
    </div>
  );
}
