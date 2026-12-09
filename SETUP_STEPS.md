# Setup steps (in order). Total time: about 15 minutes, then the builder runs.

## A. Supabase (database + login)
1. supabase.com → New project. Name: `ecu-course-registration`. Save the database password somewhere.
2. Wait until the project is ready → **SQL Editor** → New query → paste `supabase/1_schema.sql` → **Run**.
3. New query → paste `supabase/2_seed.sql` → **Run**.
4. **Authentication → Users → Add user → Create new user**. Create these 6 users (the project team), password `123456`, tick **Auto Confirm User**:
   - raghad@ecu.edu.eg (Student Affairs staff)
   - youssef@ecu.edu.eg
   - safaa@ecu.edu.eg
   - omar@ecu.edu.eg
   - mohamed@ecu.edu.eg
   - zakaria@ecu.edu.eg
5. SQL Editor → New query → paste `supabase/3_demo_users.sql` → **Run**. The result at the bottom must show the 6 accounts, with Raghad Amer as `staff`.
6. **Project Settings → API** (or the **Connect** button): copy the **Project URL** and the **anon / publishable key**. Never use the `service_role` / secret key in the app.

If the demo data gets messy before the presentation: run `2_seed.sql` then `3_demo_users.sql` again. That resets everything (the 6 accounts stay).

## B. Code builder
1. Create the project and put the `supabase` folder in its root (so the builder can read the SQL files).
2. Paste the whole `BUILD_PROMPT.md` as the first message.
3. Create `.env` with:
   ```
   VITE_SUPABASE_URL=your project URL
   VITE_SUPABASE_ANON_KEY=your anon / publishable key
   ```
4. `npm install` → `npm run dev` → try the 8 checks in section 10 of the prompt, in order.
5. If something fails, send the builder the exact check number + what you saw. Don't ask it to "improve the design": that's when it starts to look AI-made.

## C. Vercel
1. Push the project to GitHub.
2. vercel.com → Add New → Project → import the repo (Framework: Vite).
3. Environment Variables: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` → Deploy.
4. Open the link, log in as youssef and as raghad to make sure it works.

## D. Before the presentation
- Run `2_seed.sql` + `3_demo_users.sql` to reset the data.
- Follow the demo steps in README.md (Safaa → Youssef → Raghad).
- If you're asked "where is the validation?" → `src/lib/rules.js`. "Where is the all-or-nothing?" → `enroll()` in `src/lib/api.js` (one insert) and the `check_capacity` trigger in `1_schema.sql`. "Where is the security?" → the RLS policies at the end of `1_schema.sql`.
