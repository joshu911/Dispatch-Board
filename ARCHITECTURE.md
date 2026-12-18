# Eezy Schedule — project structure

## The one rule
> Everything for **one page** lives in **one folder** under `features/`.
> Anything used by **two or more pages** lives in **`components/shared/`** (UI) or **`lib/`** (data & helpers).
> Anything that talks to the database lives in **`lib/server/`** and is only used by **`app/api/`**.

Adding or changing something for one page therefore only touches that page's folder.

## Folder map

```
app/                              ROUTING ONLY — each page.tsx is 3 lines
  layout.tsx                      html/body, fonts, analytics
  globals.css                     theme + shared styles only
  dispatch/
    layout.tsx                    mounts Toast → shared data → sidebar/header frame, ONCE
    schedule/page.tsx             → <SchedulePage />
    technicians-on-leave/page.tsx → <LeavePage />
    technician-locations/page.tsx → <LocationsPage />
    export/page.tsx               → <ExportPage />
  api/                            THE BACKEND — thin route handlers over lib/server
    jobcards/route.ts             GET  ?from&to[&undated=1]     jobs in a date range
    jobcards/[id]/route.ts        PATCH { version, changes }     save; 409 if someone saved first
    technicians/route.ts          GET  active technicians
    leave/route.ts                GET  leave records
    schedule/leave-count/route.ts GET  ?date                     techs on approved leave that day
    location-assignments/route.ts GET  this week's tech → location list
    live/route.ts                 GET  live connection (Server-Sent Events)

features/                         ONE FOLDER PER PAGE (everything for that page)
  schedule/
    schedule-page.tsx             the page: wires data → components
    components/                   grid, job card, drawer, toolbar, summary, needs-review panel, date navigator
    use-schedule-view.ts          search / filters / open jobcard (UI state of this page)
    schedule.config.ts            time buckets, filter labels
    schedule.helpers.ts           small pure functions
    schedule.service.ts           data only this page needs (leave count tile)
    schedule.css                  styles only this page uses
  technicians-on-leave/           leave-page · leave.types · leave.service
  technician-locations/           locations-page · locations.types · locations.service
  export/                         export-page · export.config (columns, defaults) · export.helpers (CSV)

components/
  ui/                             shadcn primitives (generated — leave alone)
  shared/                         REUSABLE UI: app-shell, sidebar, topbar, page-header, stat-card,
                                  status-pill, data-table-card, data-state, toast
lib/
  api/                            config.ts (API base URL) · endpoints.ts (all URLs) · client.ts (fetch)
  dispatch/                       data used by 2+ pages: types · job.service · technician.service ·
                                  dispatch-provider (shared state) · use-live-updates (live connection) ·
                                  navigation (sidebar menu + ROUTES) · app-config
  server/                         SERVER ONLY: db (Postgres pool) · queries (all SQL) ·
                                  live (listens to the database, fans changes out) · http (helpers)
  date.ts · use-async.ts · utils.ts
```

## How it runs
1. Browser opens `/dispatch/schedule` → `app/layout.tsx` → `app/dispatch/layout.tsx`.
2. `dispatch/layout.tsx` mounts `ToastProvider` → `DispatchProvider` → `AppShell`. They stay mounted while you move between pages, so shared state (jobs, technicians, selected date) is not reset.
3. `DispatchProvider` loads technicians and the jobs of the selected week (plus every Pending jobcard with no date) from `/api`, which reads PostgreSQL on Aiven as the `eezy_app` user.
4. It also opens the live connection (`/api/live`). Whenever anything is saved — by another dispatcher, or by n8n from an email — the database announces it, `lib/server/live.ts` hears it, and every open screen updates. The header pill shows **Live**, **Connecting…** or **Reconnecting…**; after a drop the page reloads what it missed.
5. Editing a jobcard (drawer → **Save**) sends only the changed fields with the version you were looking at. The database re-checks double-booking and leave. If someone else saved first you get a message and the latest copy, instead of overwriting their change.

## Setup
1. Copy `.env.example` to `.env.local` and fill in `APP_DATABASE_URL` (eezy_app's connection) and `DATABASE_CA_CERT_PATH`.
2. `pnpm add pg` and `pnpm add -D @types/pg` (once), then `pnpm dev`.
3. The database schema lives on Aiven (tables, double-booking check, change announcements, users).
4. Until sign-in exists, every `/api` route answers 503 in production (`lib/server/http.ts`). Run on your own machine only.

## Recipes
- **New page:** create `features/<page>/` (copy `technicians-on-leave` as a template) → add `app/dispatch/<page>/page.tsx` → add one line to `NAV_ITEMS` in `lib/dispatch/navigation.ts`.
- **New column/field on one page:** edit that page's `*.types.ts`, the query in `lib/server/queries.ts`, and the component.
- **New field on jobs:** the database column (Aiven), `JOB_SELECT` in `lib/server/queries.ts`, and `lib/dispatch/types.ts`. Make it editable by adding it to `JobChanges` and `COLUMN` + `validateChanges` in `queries.ts`.
- **Component needed by a second page:** move it from `features/<page>/components/` to `components/shared/` and export it from `components/shared/index.ts`.
- **Change a label/number:** time slots → `schedule.config.ts`; CSV columns → `export.config.ts`; brand/user initials → `lib/dispatch/app-config.ts`.
