# Build prompt — paste everything below this line into the code builder

---

Build a **University Course Registration System** web app for the Egyptian Chinese University (ECU). It is a university project for *System Analysis and Design (INF 2101)*. The team must be able to **read and explain every file**, so keep the code simple, plain and well commented. Build exactly what is described here, nothing extra.

## 1. Stack (do not change)

- **Vite + React, JavaScript** (no TypeScript)
- **react-router-dom** for pages
- **@supabase/supabase-js** for login and database
- **One plain CSS file** `src/styles.css` (no Tailwind, no UI library, no icon library, no chart library)
- Deploy target: **Vercel**. Add `vercel.json` with a rewrite of all paths to `/index.html` so page refresh works.
- Environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (read in `src/lib/supabase.js`). Add `.env.example` with both names.

## 2. Database (already created in Supabase — do NOT create or change tables)

The SQL files are in `/supabase` in this project. Use these exact table and column names:

- `profiles` (id uuid = auth user id, email, student_code (9-digit university ID, e.g. `692501150`), full_name, role `'student'|'staff'`, program, level, completed_courses text[], credit_limit int, active bool) — **D1 Accounts & Academic Records**
- `courses` (code PK e.g. `'CSC 1100'`, title, credit_hours, prerequisites text[], department, description) — **D2**
- `sections` (id PK e.g. `'CSC 1100-01'`, course_code, semester, instructor, days text[] e.g. `['Sat','Mon']`, start_time `'09:00:00'`, end_time, room, capacity, status `'draft'|'published'|'inactive'`) — **D2**
- `registration_periods` (semester PK, registration_open date, registration_close date, drop_deadline date) — **D2**
- `app_settings` (single row id = 1: current_semester, demo_today date or null) — **D2**
- `enrollments` (id, student_id, section_id, status `'enrolled'|'dropped'`, created_at, dropped_at) — **D3 Enrollment Records**
- `audit_log` (id, at, actor_id, actor_email, action, details)
- view `section_seats` (section_id, capacity, taken) — seat counts readable by everyone, no names

Row Level Security is already set: students only see their own profile and enrollments; staff see everything. A database trigger rejects an enrollment when the section is full with the error message `Section <id> is full` — show that message to the user if it happens.

Days of the week used everywhere, in this order: **Sat, Sun, Mon, Tue, Wed, Thu**.

**"Today" in the app** = `app_settings.demo_today` if it is set, otherwise the real date. Use one helper `getToday(settings)` everywhere. This lets staff move the date during the presentation.

## 3. File structure (keep exactly this)

```
src/
  main.jsx
  App.jsx                 routes + auth guard
  styles.css
  lib/
    supabase.js           creates the client
    api.js                ALL database calls live here, one function per action
    rules.js              ALL registration rules, pure functions, no React, no Supabase
    format.js             time/date helpers (e.g. "09:00:00" -> "9:00 AM", "Sat, Mon")
  components/
    Layout.jsx            header, nav, footer
    Notice.jsx            success / warning / error message box
    ValidationChecklist.jsx
    TimetableGrid.jsx
  pages/
    Login.jsx                          UC-01
    student/Browse.jsx                 UC-02
    student/Register.jsx               UC-03
    student/MyCourses.jsx              UC-04 (drop)
    student/Timetable.jsx              UC-05
    staff/Courses.jsx                  UC-06 courses & sections
    staff/Periods.jsx                  UC-06 registration period + demo date
    staff/Reports.jsx                  UC-07
    staff/AuditLog.jsx
    Team.jsx                           Project & team page (public)
  data/
    team.js                            team members, roles, project facts (static)
README.md
vercel.json
.env.example
```

Put a one-line comment at the top of every page naming its use case and DFD process, e.g. `// UC-03 Register Courses — DFD Process 3.0 (3.1–3.4)`.

## 4. Business rules — `src/lib/rules.js`

Pure functions only. Each returns `{ step, label, ok, message }`. Times are `'HH:MM:SS'` strings, so they can be compared as strings.

- `checkRegistrationWindow(period, today)` → step `'3.1'`, label "Registration window". OK if `registration_open <= today <= registration_close`. Message when OK: `Open until 15 Jan 2027`; when not: `Registration is closed (opens 1 Jan 2027, closes 15 Jan 2027)`.
- `checkPrerequisites(student, cartCourses)` → step `'3.2'`, label "Prerequisites". Every prerequisite of every cart course must be in `student.completed_courses`. Message lists what is missing, e.g. `CSC 2201 needs CSC 1200`.
- `checkDuplicates(student, cartSections, enrolledSections)` → step `'3.2'`, label "Duplicate / completed courses". Fail if the student already completed the course, is already enrolled in any section of the same course, or the cart holds two sections of the same course.
- `checkCreditLimit(student, enrolledCredits, cartCredits)` → step `'3.2'`, label "Credit-hour limit". OK if `enrolledCredits + cartCredits <= student.credit_limit`. Message: `15 / 18 credit hours`.
- `sectionsOverlap(a, b)` → true if they share at least one day AND `a.start_time < b.end_time && b.start_time < a.end_time`.
- `checkTimetableConflicts(cartSections, enrolledSections)` → step `'3.3'`, label "Timetable conflicts". Check cart vs enrolled AND cart vs cart. Message names the pair, e.g. `INF 2101-01 clashes with CSC 2301-02 (Sat, Mon 9:00 AM)`.
- `checkCapacity(cartSections, seats)` → step `'3.3'`, label "Seat availability". Fail if `taken >= capacity` for any cart section.
- `validateRegistration({ student, period, today, cartSections, enrolledSections, coursesByCode, seats })` → runs ALL checks above (does not stop at the first failure) and returns `{ ok, checks }`.
- `canDrop(period, today)` → OK if `today <= drop_deadline`.

## 5. Data access — `src/lib/api.js`

One small async function per action, each throws on error. Examples: `signIn(email, password)`, `signOut()`, `getMyProfile()`, `getSettings()`, `getPeriod(semester)`, `getCourses()`, `getSections(semester, { publishedOnly })`, `getSeats()`, `getMyEnrollments()`, `enroll(studentId, sectionIds)`, `dropEnrollment(enrollmentId)`, `saveCourse(course)`, `saveSection(section)`, `setSectionStatus(id, status)`, `savePeriod(period)`, `setDemoToday(date)`, `getAllEnrollments()`, `getAuditLog()`, `logAudit(action, details)`.

- `enroll` must insert **all selected sections in one single `insert([...])` call** so it is all-or-nothing (DFD 3.4 — no partial enrollment).
- Dropping = update `status = 'dropped'`, `dropped_at = now`.
- `logAudit` inserts into `audit_log` with the current user's id and email. Call it after: login, successful registration, rejected registration, drop, course save, section save/status change, period save, demo date change.

## 6. Pages

### Login — UC-01 (`/login`)
- Email + password form, "Sign in" button. Errors: "Incorrect email or password", or "This account is inactive" (if `profiles.active` is false → sign out again).
- After login, read `profiles.role`: student → `/student/browse`, staff → `/staff/courses`.
- Under the Sign in button a text link "About this project and team" → `/team`.
- Below the form a small grey box "Demo accounts (password: demo1234)" listing `ahmed@ecu.edu.eg`, `mariam@ecu.edu.eg`, `omar@ecu.edu.eg` (students) and `affairs@ecu.edu.eg` (Student Affairs). Clicking one fills the email and password fields.
- Route guard in `App.jsx`: not logged in → `/login`; a student opening a `/staff` page (or the opposite) → redirect to their own home with the message "You do not have access to that page."

### Student header strip (on every student page, under the nav)
One line of plain text: `Ahmed Mostafa · ID 692501150 · Computer Science, Level 2 · Registered: 6 / 18 credit hours · Spring 2027 registration: OPEN until 15 Jan 2027` (or `CLOSED`, shown in red text).

### Browse Courses — UC-02 (`/student/browse`)
- Search input (course code or title) and filters: Department (select), Day (select), checkbox "Only courses I can take" (prerequisites met), checkbox "Hide full sections".
- A table grouped by course: course row (code, title, credit hours, prerequisites) and under it its **published** sections: Section, Instructor, Days, Time, Room, Seats (`23 / 40` and the text "Full" in red when full), and a status column: `Can register`, `Missing prerequisite`, `Full`, `Already enrolled`, `Completed`.
- Each available section has an "Add to cart" button. The cart lives in React state shared with the Register page (store it in a context or in `localStorage`).

### Register — UC-03 (`/student/register`) — the most important page
- Left: **Registration cart** table (section, course, credit hours, days/time, Remove). Under it: `Current: 6 h + Cart: 6 h = 12 / 18 credit hours`.
- Right: **Timetable preview** (TimetableGrid) showing enrolled sections and cart sections in different styles; any clashing blocks get a red border.
- Button **"Check and register"**:
  1. Load fresh seats and enrollments, run `validateRegistration`.
  2. Always show **ValidationChecklist**: one row per check with its step number, label, `Passed` (green text) or `Failed` (red text) and the message. Last row: `3.4 Save enrollment — Saved` or `Not saved — fix the failed checks above. Nothing was registered.`
  3. If all checks pass: call `enroll`, clear the cart, show success Notice `Registered 2 sections (6 credit hours).`, log `REGISTER`.
  4. If any check fails: do not call `enroll`, log `REGISTER_REJECTED` with the reasons.
  5. If `enroll` throws (e.g. someone took the last seat), show the database message in an error Notice.

### My Courses / Drop — UC-04 (`/student/my-courses`)
- Table of my enrolled sections for the current semester with a "Drop" button. Show `Drop deadline: 5 Feb 2027 (27 days left)`.
- "Drop" opens a simple confirm box (a small inline panel, not `window.confirm`) → `dropEnrollment` → success Notice, log `DROP`.
- After the deadline the button is disabled and the text says `Drop deadline has passed`.
- Below: "Dropped this semester" list (greyed).

### Timetable — UC-05 (`/student/timetable`)
- TimetableGrid: columns Sat → Thu, rows = the distinct start times of my enrolled sections, sorted. Each cell: course code, section number, room, time. Total credit hours under the grid.
- "Print timetable" button → `window.print()`; add `@media print` CSS that hides header/nav/buttons.
- On screens under 700px wide, show it as a list grouped by day instead of a grid.

### Staff — Courses & Sections — UC-06 (`/staff/courses`)
- Courses table + "Add course" form (code, title, credit hours, department, prerequisites as checkboxes of existing course codes, description). Edit opens the same form filled in.
- Sections table for the current semester: ID, course, instructor, days, time, room, `taken / capacity`, status, actions (Edit, Publish, Deactivate).
- "Add section" form: course (select), section number, instructor, days (checkboxes Sat–Thu), start time, end time, room, capacity, status. Section id = `<course code>-<section number>`.
- Validation before saving (DFD 2.2), shown as error Notice: required fields, start < end, capacity ≥ 1, capacity not below seats already taken, same room not used by another section at an overlapping time on the same day.

### Staff — Registration Period — UC-06 (`/staff/periods`)
- Form: registration open date, close date, drop deadline for the current semester → save.
- Box **"Demo date (for the presentation)"**: date input + "Set" and "Use real date" buttons → `setDemoToday`. Show `The system currently treats today as 5 Jan 2027`.

### Staff — Reports — UC-07 (`/staff/reports`)
- 4 summary numbers in a row: Total enrollments, Students registered, Sections full, Average seat fill %.
- Table per section: Course, Section, Instructor, Enrolled, Capacity, Fill %, and a simple **horizontal bar made with a plain `<div>` whose width is the fill %** (grey bar; dark red when ≥ 95%). Sortable by clicking column headers. Filter by department.
- "Export CSV" button (build the CSV string in JS and download it).
- No student names anywhere on this page (privacy requirement).

### Staff — Audit Log (`/staff/audit`)
- Table: time, user email, action, details. Newest first. Filter by action.

### Project & Team (`/team`) — public, no login needed, also linked in the nav for both roles
Data lives in `src/data/team.js` (plain array/object, easy to edit). Same plain portal style, no photos, no avatars, no cards with shadows.

1. Title "University Course Registration System" and the line `System Analysis and Design [INF 2101] · Faculty of Computers and Information Systems · Egyptian Chinese University · Academic Year 2026/2027`.
2. **Project Team** table — Name | Student ID | Role | Responsibilities:
   - Raghad Amer | 692501047 | Project Manager | Schedule, budget, milestones and risk monitoring
   - Safaa Mohamed | 692500563 | Functional Lead | Confirming academic rules and stakeholder needs
   - Mohamed Said | 692500724 | Systems Analyst | Requirements, use cases and DFDs
   - Youssef Hassan | 692501281 | Technical Lead | Architecture, database, security and integration
   - Omar Mohamed | 692501283 | Developer / Tester | Prototype, validation tests and documentation
   - Zakaria Ahmed | 692500821 | Programmer / Tester | Registration rules, concurrency and acceptance tests
   Under the table: `Teaching Assistant: Retaj Abdelrhman Qasem`.
3. **Project at a glance** — a simple two-column definition table:
   - Methodology: Waterfall, 100 calendar days (13 Oct 2026 – 20 Jan 2027)
   - Development cost: $24,000 · Operating cost: $4,000 / year
   - Tangible benefits: $18,000 / year
   - ROI (3 years): 50% · Break-even: 1.71 years
   - Feasibility decision: Proceed (conditional on integration testing and management approval)
   - Users: Students, Student Affairs Staff
   - Data stores: D1 Accounts & Academic Records, D2 Course Offerings & Rules, D3 Enrollment Records
4. **How the prototype maps to the analysis** — the same traceability table as in the README (Page | Use case | DFD process | Data stores), each page name a link to that page.

## 7. Design — must look like a real university portal, NOT like an AI-generated app

Strictly follow these rules:

- **Colours:** white page background `#ffffff`; text `#1d1d1f`; ECU navy `#1b2f5b` for the nav bar and primary buttons; ECU red `#a6192e` only for the thin top bar, the logo text and errors/"Full"; borders `#cfd4dc`; table header background `#eef1f6`; zebra rows `#f7f8fa`; success text `#1e6b34`.
- **No gradients, no glassmorphism, no glowing shadows, no emojis, no icons, no rounded "pill" cards, no hero banners, no dark mode.** Border radius max 3px. Shadows: none.
- **Font:** `"Segoe UI", Arial, Helvetica, sans-serif`, 15px body, line-height 1.5. Headings normal weight 600, not huge (h1 22px, h2 18px).
- **Header (Layout.jsx):** 4px red bar at the very top → white header with the text "Egyptian Chinese University" (red, bold) and under it "Faculty of Computers and Information Systems — Student Registration Portal" (grey, 13px); on the right: user name, role, and a "Sign out" text link → navy nav bar with white text links for the role's pages (active link underlined) → breadcrumb line in grey 13px, e.g. `Home / Registration / Register Courses`.
- **Content:** max width 1100px, centered, 24px padding. Page title, then a one-line grey description, then content.
- **Tables:** full width, 1px borders, header row `#eef1f6`, zebra rows, 8px cell padding, numbers right-aligned. Wrap every table in a `div` with `overflow-x: auto` for phones.
- **Forms:** label above input, inputs 1px `#cfd4dc` border, 8px padding, focus outline navy. Buttons: rectangular, navy background white text; secondary = white with navy border; danger = red border red text.
- **Notices:** full-width box with a 4px left border (green / amber `#b26a00` / red) and a light background of the same colour.
- **Footer:** grey 13px text on two lines: `© 2027 Egyptian Chinese University · Faculty of Computers and Information Systems · INF 2101 Project` and `Developed by Raghad Amer, Safaa Mohamed, Mohamed Said, Youssef Hassan, Omar Mohamed, Zakaria Ahmed · TA: Retaj Abdelrhman Qasem · ` followed by a link "Project team" → `/team`.
- Use real-sounding wording ("Spring 2027 registration", "Credit hours", "Drop deadline"), never marketing text.

## 8. Responsive

- Breakpoint 700px: nav links wrap onto two lines (no hamburger needed), forms become one column, the Register page stacks cart above the timetable, timetable becomes a day list, summary numbers become 2 per row.
- Test at 375px, 768px and 1280px widths: nothing may overflow horizontally except inside table scroll containers.

## 9. README.md

Write: what the system is; how to run (`npm install`, copy `.env.example` to `.env`, `npm run dev`); how to deploy on Vercel (add the two env vars); demo accounts; and this traceability table:

| Page | Use case | DFD process | Data stores |
|---|---|---|---|
| Login | UC-01 Authenticate User | 1.0 (1.1–1.3) | D1 |
| Browse Courses | UC-02 View Course Offerings | 4.0 read | D2 |
| Register | UC-03 Register Courses | 3.0 (3.1–3.4) | D1, D2, D3 |
| My Courses | UC-04 Drop Courses | 3.0 | D2, D3 |
| Timetable | UC-05 View Timetable | 4.1–4.2 | D2, D3 |
| Courses & Sections, Registration Period | UC-06 Manage Course Data | 2.0 (2.1–2.3) | D2 |
| Reports | UC-07 View Enrollment Reports | 4.2 | D2, D3 |

## 10. Must work end to end (check each one before finishing)

1. Mariam adds **Data Structures (CSC 2201-01)** → Check and register → "Prerequisites: Failed — CSC 2201 needs CSC 1200" and nothing is saved.
2. Mariam adds **MTH 1201-01** → "Seat availability: Failed — MTH 1201-01 is full (30 / 30)".
3. Ahmed adds **CSC 2301-02** and **INF 2101-01** → "Timetable conflicts: Failed — INF 2101-01 clashes with CSC 2301-02". He removes INF 2101-01, adds **INF 2101-02** → all checks pass → registered → his timetable and the seat counts update.
4. Ahmed drops a course → seat count goes down by one.
5. Staff sets the demo date to **20 Jan 2027** → students see "Registration: CLOSED" and Check and register fails at step 3.1.
6. Staff Reports shows the bars and exports a CSV; Audit Log shows all of the above.
7. `/team` opens without logging in and shows all 6 team members with IDs.
8. `npm run build` finishes with no errors and there are no errors in the browser console.
