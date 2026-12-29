# Cost Control

Feasibility, BOQ, variations and payment certificates for construction projects. Next.js 16 and Supabase.

Phase 1 is here: the database, login and signup, and the top navbar. The dashboards come next.

## Set it up

1. Create a project on [supabase.com](https://supabase.com).
2. In its **SQL Editor**, run `supabase/schema.sql` once, then `supabase/seed.sql` for the sample project.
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

## Check the database rules

With Docker running, in this folder:

```bash
npx supabase init
npx supabase start
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -f supabase/schema.sql
npx supabase test db
```
