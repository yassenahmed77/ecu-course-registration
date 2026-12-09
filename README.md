# University Course Registration System — Egyptian Chinese University

Prototype for **System Analysis and Design (INF 2101)**, Faculty of Computers and Information Systems, Academic Year 2026/2027.

Students browse the sections offered this semester (each section meets one day a week for a 2-hour lecture), select one section per course and register. Before anything is saved, the system checks the registration window, prerequisites, duplicates, the credit-hour limit, timetable clashes and free seats; either all selected sections are saved or none are. Students can drop sections until the drop deadline and print their timetable. Student Affairs staff manage courses, sections and the registration period, and view enrollment reports and an audit log.

Built with Vite + React (JavaScript), react-router-dom and Supabase (login + PostgreSQL database).

## Run locally

1. Set up the Supabase database first: see `SETUP_STEPS.md` (run the three files in `supabase/` in order).
2. Then:

```bash
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
# edit .env: put your Supabase Project URL and anon / publishable key
npm run dev
```

Open the address Vite prints (usually http://localhost:5173).

Use only the **anon / publishable** key. Never put the `service_role` key in the app.

## Deploy on Vercel

1. Push the project to GitHub.
2. vercel.com → Add New → Project → import the repository (Framework preset: Vite).
3. Add two Environment Variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Deploy. `vercel.json` sends every path to `index.html`, so refreshing any page works.

## Demo accounts (password: `123456`)

The demo accounts are the project team.

| Email | Name | Role |
|---|---|---|
| raghad@ecu.edu.eg | Raghad Amer | Student Affairs (staff) |
| youssef@ecu.edu.eg | Youssef Hassan | Student, Level 2 — already in CSC 2201-01 and MTH 1201-02 (6 credit hours) |
| safaa@ecu.edu.eg | Safaa Mohamed | Student, Level 1 — no passed courses |
| omar@ecu.edu.eg | Omar Mohamed | Student, Level 3 — 21-hour limit |
| mohamed@ecu.edu.eg | Mohamed Said | Student, Level 2 — no registrations |
| zakaria@ecu.edu.eg | Zakaria Ahmed | Student, Level 1 |

To reset the demo data, run `supabase/2_seed.sql` and then `supabase/3_demo_users.sql` again.

## Demo steps (in this order)

1. **Safaa** → Browse Courses → clicks **Select section** on **CSC 2201-01 Data Structures** → Register → Check and register → *Prerequisites: Failed — CSC 2201 needs CSC 1200*. Nothing is saved.
2. **Safaa** → Browse Courses → **MTH 1201-01** shows **Complete** (30 / 30) and its Select section button is disabled.
3. **Youssef** → selects **CSC 2301-02** and **INF 2101-01** (both Saturday 9:00 – 11:00 AM) → Check and register → *Timetable conflicts: Failed — INF 2101-01 clashes with CSC 2301-02 (Saturday 9:00 – 11:00 AM)*. On Browse he clicks **Replace** on **INF 2101-02** (Thursday 11:15 AM – 1:15 PM, no clash with his MTH 1201-02 on Thursday 9:00 – 11:00 AM) ("Replace INF 2101-01 with INF 2101-02?") → Check and register → all checks pass → registered. His timetable and the seat counts update.
4. **Youssef** → My Courses → drops a course → the seat count goes down by one.
5. **Raghad** → Registration Period → sets the demo date to **20 Jan 2027** → students now see *Registration: Closed* and Check and register fails at step 3.1.
6. **Raghad** → Reports (bars, CSV export) and Audit Log (every step above).

Section labels on Browse: **Available**, **Complete** (no seats left — taken ≥ capacity), **Missing prerequisite**, **Enrolled**, **Selected**, **Passed** (course already passed). A student can hold only one section per course.

Timetable: a weekly calendar (Saturday to Thursday) on every screen size; tap or click a class to see its details.

## Tests

`npm test` runs the clash-rule tests in `src/lib/rules.test.js` (Vitest), including the Youssef scenario read straight from `supabase/2_seed.sql`.

## Traceability to the analysis

| Page | Use case | DFD process | Data stores |
|---|---|---|---|
| Login | UC-01 Authenticate User | 1.0 (1.1–1.3) | D1 |
| Browse Courses | UC-02 View Course Offerings | 4.0 read | D2 |
| Register | UC-03 Register Courses | 3.0 (3.1–3.4) | D1, D2, D3 |
| My Courses | UC-04 Drop Courses | 3.0 | D2, D3 |
| Timetable | UC-05 View Timetable | 4.1–4.2 | D2, D3 |
| Courses & Sections, Registration Period | UC-06 Manage Course Data | 2.0 (2.1–2.3) | D2 |
| Reports | UC-07 View Enrollment Reports | 4.2 | D2, D3 |

Data stores: **D1** Accounts & Academic Records (`profiles`), **D2** Course Offerings & Rules (`courses`, `sections`, `registration_periods`, `app_settings`), **D3** Enrollment Records (`enrollments`).

## Where things are

| Question | Answer |
|---|---|
| Where is the validation? | `src/lib/rules.js` — every registration rule (3.1–3.3) and the staff course/section checks (2.2) as plain functions |
| Where is the all-or-nothing save? | `enroll()` in `src/lib/api.js` (one single insert) and the `check_capacity` trigger in `supabase/1_schema.sql` |
| Where is the security? | The Row Level Security policies at the end of `supabase/1_schema.sql`, and the route guard in `src/App.jsx` |
| Where are the database calls? | `src/lib/api.js`, one function per action |
| Where is "today" decided? | `getToday()` in `src/lib/format.js`: the staff demo date if set, otherwise the real date |

## Files

```
src/
  main.jsx                 entry point
  App.jsx                  routes, auth guard, shared state (profile, settings, enrollments, selected sections)
  styles.css               the only stylesheet
  lib/supabase.js          Supabase client
  lib/api.js               all database calls
  lib/rules.js             all registration rules (pure functions)
  lib/rules.test.js        Vitest tests for the timetable-clash rules
  lib/format.js            time / date helpers
  components/              Layout, Notice, Schedule, ValidationChecklist, TimetableGrid
  pages/                   one file per page (see the traceability table)
  data/team.js             team members and project facts
supabase/                  SQL: schema + RLS, demo data, demo accounts
```
