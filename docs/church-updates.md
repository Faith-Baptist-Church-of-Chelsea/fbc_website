# Church Updates: calls and texts (/robocall)

Replaces Dial My Calls. Staff record a phone message or type a text and it
goes to everyone on the contact list, now or at a scheduled time.

- `/robocall` — staff pages (sign-in required): Send, History, Contacts, Replies.
- `/robocall/join` — public sign-up wording. Carriers read this page when the
  church registers for texting. The wording is a DRAFT until the Pastor approves it.
- `/api/updates/cron` — the scheduler, run every minute by Vercel (needs `CRON_SECRET`).
- `/api/updates/telnyx/voice` and `/sms` — Telnyx reports call and text results
  here. Anything not signed by Telnyx is refused.

The app was built and tested separately in `FBC Robocaller/web` and copied in.
**Do not rewrite the calling logic** (`lib/updates/call-flow.js`, `send.js`,
`webhooks.js`); those rules were proven with real test calls.

## Test mode

Nothing is called or texted unless `SENDING_ENABLED` is exactly `true`.
In any other state every send finishes as "Simulated". It stays `false`
until the owner says to go live.

## What differs from the original handoff

- **The pages live at `/robocall`, not `/updates`** (Steven's choice, Dec 2026). Only the
  page addresses moved. The scheduler and Telnyx addresses are still under
  `/api/updates/`, and the code folders are still `lib/updates` and `components/updates`.
- **The database setting is `UPDATES_DATABASE_URL`, not `DATABASE_URL`.** This
  site's `DATABASE_URL` is the painting page's database and is shared with
  Preview builds. Contacts must be Production-only, so the app has its own
  setting. A Preview build has no database and `/robocall` refuses to run there.
- `app/robocall/updates.css` has a short block at the end that undoes the
  site's base styles inside `/robocall` (paragraph spacing, link underlines,
  the file button, and a clash with the site's `.table` class).
- `next.config.ts` allows the microphone on `/robocall` only (the Record
  button), raises the upload limit for recordings to 4 MB, and keeps `pg` and
  `@electric-sql/pglite` out of the bundle.
- `instrumentation.js` runs the scheduler every 20 seconds on your own
  computer only. It does nothing on Vercel or when a real database is set.

## Environment variables (Production only)

| Name | Value |
|---|---|
| `SENDING_ENABLED` | `false` until go-live |
| `UPDATES_DATABASE_URL` | a Postgres database used only by this app |
| `APP_URL` | `https://fbcchelsea.org` (no `www`, no trailing slash) |
| `CRON_SECRET` | already set for the site's other scheduled jobs |
| `TELNYX_API_KEY` | secret; the owner adds it |
| `TELNYX_PUBLIC_KEY`, `TELNYX_CONNECTION_ID`, `FROM_NUMBER` | from the handoff |
| `SIGNUP_KEYWORD` | `JOIN` |
| `MAX_ACTIVE_CALLS` | `10` |

## Sign-ins

Run once per person; it asks for the email and a password (10+ characters).
Running it again for the same email resets a forgotten password.

    UPDATES_DATABASE_URL='<production url>' node scripts/add-user.mjs

## Local testing

With no `UPDATES_DATABASE_URL`, the app uses a throwaway database in `.data/`
(git-ignored). `node --test test/updates.test.mjs` runs the 7 tests.

## Before going live

- One real call through the site to the owner's own number.
- Texting has never been tried for real. It needs the church number
  text-enabled in Telnyx (hosted SMS), 10DLC registration, and a messaging
  profile whose inbound webhook is `https://fbcchelsea.org/api/updates/telnyx/sms`.
- The Pastor approves the wording on `/robocall/join`.
- Confirm Telnyx's limit on simultaneous calls and adjust `MAX_ACTIVE_CALLS`.
- All contacts are treated as Michigan time for the 9am to 8pm limit.
