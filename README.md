# Personal Planner

React/Vite personal planner with Supabase sync. The browser still keeps a
localStorage cache, but the source of truth is the signed-in user's Supabase
row.

## Local run

```bash
npm install
copy .env.example .env.local
npm run dev
```

Fill `.env.local` with your Supabase project URL and publishable/anon key.

## Supabase setup

Run this in the Supabase SQL editor:

```sql
create table if not exists public.planner_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.planner_states enable row level security;

create policy "Users can read their planner state"
on public.planner_states
for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can insert their planner state"
on public.planner_states
for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their planner state"
on public.planner_states
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
```

Enable email OTP/magic-link sign-in in Supabase Auth. Add your deployed site URL
to Auth > URL Configuration > Site URL and Redirect URLs.

## Sync behavior

- Each user has one `planner_states` row.
- Every save increments `revision`.
- Updates include the revision the browser last saw.
- If another device already saved a newer revision, the app shows a conflict.
- `Use server` accepts the newer Supabase state.
- `Keep this` overwrites Supabase with the current browser state.

## Hosting

This app can be hosted as a static Vite site.

Recommended Vercel settings:

- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`

`VITE_SUPABASE_ANON_KEY` is still accepted for older Supabase projects.

After changing environment variables in Vercel, redeploy so Vite bakes the new
values into the client bundle.
