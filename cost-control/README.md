# Cost Control

Feasibility, BOQ, variations and payment certificates for construction projects. Next.js 16 and Supabase.

- **Phase 1:** the database, login and signup, and the top navbar
- **Phase 2:** import of Revit schedules and Excel BOQs, at `/projects/[id]/import`

The dashboards are not built yet.

## Set it up

1. Create a project on [supabase.com](https://supabase.com).
2. In its **SQL Editor**, run `supabase/schema.sql` once, then `supabase/seed.sql` for the sample project.
   Did you already run the Phase 1 version of these? Then run only `supabase/upgrade-phase-2.sql`. It keeps your data.
3. In **Authentication > URL Configuration**, set the Site URL to `http://localhost:3000` and add
   `http://localhost:3000/auth/callback` to the Redirect URLs. Add the real address too once the app is online.
4. Copy `.env.example` to `.env.local` and fill in the project URL and the publishable key.
5. Run the app and open http://localhost:3000:

```bash
npm install
npm run dev
```

Supabase confirms each new email address with a link. Its built-in mail service only writes to the members of your
Supabase organization, a few emails an hour. For the whole team, add your own mail server under **Authentication > Emails**.

## Import a file

Open **Import BOQ** in the navbar and drop an `.xlsx`, `.xls` or `.csv` file, or the `.txt` file that Revit exports from a
schedule. Two samples are in `samples/`; the Revit one has a few mistakes in it on purpose.

1. The columns are matched by their names. Change any of them in the dropdowns.
2. The table shows what each row will do. Red rows are left out: no description, no or zero quantity, an element ID that is
   in the file twice, or a unit that differs from the BOQ.
3. **Upsert to Project BOQ** saves all the other rows together, or none if something fails.

| The row's element ID | What happens |
|---|---|
| is already in the project | only the quantity changes; the rate, approved variations, description and unit stay |
| is new | a new BOQ item |
| no column is matched to it | a new BOQ item, unless the same one is already there; a later import cannot update it |

The element ID (`revit_element_id`) is Revit's Element ID or Type Mark, or the Item Code of an Excel BOQ. Use the same one in
every export: it is how an item is found again. `1,234.50 m²` becomes `1234.5` and `m2`, and lengths in mm or cm become metres.

The Excel reader (`xlsx`) installs from `cdn.sheetjs.com`, its maker's own site: the copy on npm is old and has known
security holes.

An Engineer imports quantities only, never rates. The file is read in the browser and is not stored.

## Who may do what

The database enforces this, whatever the screen shows.

| | PM | QS | Engineer |
|---|---|---|---|
| Projects | everything | read | read |
| Feasibility | everything | read, write | no access |
| BOQ | everything | read, write | read, import quantities |
| Variations | everything, approves | read, write until approved | read, add as Pending |
| Payment certificates | everything, approves | read, write until approved | no access |
| Monthly progress | everything | read | no access |

Only a PM deletes. `approved_variations` on a BOQ item is added up by the database and cannot be typed in.

**People choose their own role when they sign up, and PM can do everything.** Before real figures go in, close new signups
(**Authentication > Sign In / Providers**) once the team is registered.

To change someone's role from the SQL Editor:

```sql
update public.profiles set role = 'PM' where email = 'name@example.com';
```

## Tests

`npm test` checks how files are read. For the database rules, with Docker running, in this folder:

```bash
npx supabase init
npx supabase start
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -f supabase/schema.sql
npx supabase test db
```
