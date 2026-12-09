# Eezy Schedule — project structure

## The one rule
> Everything for **one page** lives in **one folder** under `features/`.
> Anything used by **two or more pages** lives in **`components/shared/`** (UI) or **`lib/`** (data & helpers).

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

features/                         ONE FOLDER PER PAGE (everything for that page)
  schedule/
    schedule-page.tsx             the page: wires data → components
    components/                   grid, job card, drawer, toolbar, summary, double-booked panel, date navigator
    use-schedule-view.ts          search / filters / open jobcard (UI state of this page)
    schedule.config.ts            time buckets, filter labels
    schedule.helpers.ts           small pure functions
    schedule.service.ts           data only this page needs (leave count tile)
    schedule.css                  styles only this page uses
  technicians-on-leave/           leave-page · leave.types · leave.data (placeholder) · leave.service (swap point)
  technician-locations/           locations-page · locations.types · locations.data · locations.service
  export/                         export-page · export.config (columns, defaults) · export.helpers (CSV)

components/
  ui/                             shadcn primitives (generated — leave alone)
  shared/                         REUSABLE UI: app-shell, sidebar, topbar, page-header, stat-card,
                                  status-pill, data-table-card, data-state, toast
lib/
  api/                            config.ts (mock/backend switch) · endpoints.ts (all URLs) · client.ts (fetch)
  dispatch/                       data used by 2+ pages: types · mock-data · job.service · technician.service ·
                                  dispatch-provider (shared state) · navigation (sidebar menu + ROUTES)
  date.ts · use-async.ts · utils.ts
```

## How it runs
1. Browser opens `/dispatch/schedule` → `app/layout.tsx` → `app/dispatch/layout.tsx`.
2. `dispatch/layout.tsx` mounts `ToastProvider` → `DispatchProvider` → `AppShell`. They stay mounted while you move between pages, so shared state (jobs, technicians, selected date) is not reset.
3. `DispatchProvider` calls `getTechnicians()` and `getJobs()`. Each service looks at `USE_MOCK_DATA`: placeholder data, or an HTTP call to the backend.
4. The page component (`SchedulePage`) reads shared data with `useDispatchData()`, keeps its own UI state in `useScheduleView()`, and renders its components.
5. Pages with their own data (Leave, Locations) load it through their own `*.service.ts` with `useAsync`.
6. Editing a jobcard calls `updateJob()` → screen updates immediately → service saves → rolls back with a message if the save fails.

## Switching from placeholders to the backend
1. Copy `.env.example` to `.env.local`, set `NEXT_PUBLIC_USE_MOCK_DATA=false` and `NEXT_PUBLIC_API_BASE_URL`, restart `pnpm dev`.
2. Make these endpoints answer (paths are all in `lib/api/endpoints.ts`):
   `GET/PATCH /jobcards`, `GET /technicians`, `GET /leave`, `GET /location-assignments`, `GET /schedule/leave-count?date=`
3. If the backend's field names differ, edit the `*FromApi` function in that service file — it is the only place that knows backend field names:
   `lib/dispatch/job.service.ts`, `lib/dispatch/technician.service.ts`,
   `features/technicians-on-leave/leave.service.ts`, `features/technician-locations/locations.service.ts`.
4. Delete the `*.data.ts` / `mock-data.ts` files when you no longer need placeholders.

## Recipes
- **New page:** create `features/<page>/` (copy `technicians-on-leave` as a template) → add `app/dispatch/<page>/page.tsx` → add one line to `NAV_ITEMS` in `lib/dispatch/navigation.ts`.
- **New column/field on one page:** edit that page's `*.types.ts`, `*.data.ts`, `*.service.ts` mapper and component. Nothing else changes.
- **New field on jobs:** `lib/dispatch/types.ts`, `mock-data.ts`, `job.service.ts` (shared by Schedule and Export).
- **Component needed by a second page:** move it from `features/<page>/components/` to `components/shared/` and export it from `components/shared/index.ts`.
- **Change a placeholder label/number:** time slots → `schedule.config.ts`; CSV columns → `export.config.ts`; brand/user initials → `lib/dispatch/app-config.ts`.
