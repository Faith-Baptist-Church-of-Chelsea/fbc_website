# Church painting sign-up page (/paint)

A volunteer tool, not a public page: not in any menu, noindex, and blocked
in robots.txt. Two shared codes, no individual accounts.

## Setup (done once, in Vercel)

- **Database:** a Neon Postgres database (Free plan) connected to the
  fbc-website project. The integration adds `DATABASE_URL` for Production
  and Preview. Tables are created and the starting room list loaded the
  first time the page runs.
- **Codes:** two project environment variables, for Production and Preview:
  - `PAINT_ADMIN_CODE` — Steven's admin code. Can only be changed here.
  - `PAINT_PAINTER_CODE` — the code painters are given. Once the admin
    changes it from the admin page, the new one (stored hashed in the
    database) wins and this variable is no longer used.
- Changing either variable needs a redeploy before it takes effect.

## How it works

- `/paint` — code box. A painter code shows the room list; the admin code
  lands on `/paint/admin`.
- `/paint/room/[id]` — one room: who's coming, sign up / edit / cancel,
  and the three status buttons (Not started, First coat done, Finished).
- `/paint/admin` — hours finished vs. hours due (target weeks run
  Monday–Sunday), percent complete, every sign-up in date order, rooms,
  group painting days, and the painter-code form.
- `/paint/admin/room/[id]` (or `new`) — edit or add a room.

Every sign-up starts as "Waiting for OK". The admin taps Approve on
`/paint/admin`; painters are told not to start until their sign-up shows
"Approved". A painter's later edit clears the approval; an admin's edit
keeps it. An optional phone/email on the sign-up is shown only to the admin.

Painters can only edit sign-ups made from their own phone (a random
device cookie); the admin can edit any. Wrong codes are counted per
address in the database: 8 in 15 minutes locks that address out.

Code lives in `app/paint/`, `components/paint/`, and `lib/paint/`
(`db.ts` schema and queries, `auth.ts` codes and sessions, `seed.ts` the
starting room list, `dates.ts` the Monday–Sunday week rules).
