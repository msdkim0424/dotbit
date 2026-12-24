# Supabase setup for parent accounts

Parent accounts and sync need three things in the Supabase project
(`itwwqqgvhgncjnxsdabb`, the one in `.replit`). Until they're done, the app still works: everything
stays on the device, and sign-in shows an error.

## 1. Create the tables (once)

1. Open the SQL editor: https://supabase.com/dashboard/project/itwwqqgvhgncjnxsdabb/sql/new
2. Paste all of `supabase/migrations/20261224_dotbit_families.sql` and press **Run**.
   You can run it again safely; it changes nothing the second time.
3. Check it worked by running this in the same editor:

   ```sql
   select tablename, rowsecurity from pg_tables
   where schemaname = 'public' and tablename in ('children', 'child_progress', 'child_nights', 'child_notes');
   ```

   You should see four rows, all with `rowsecurity = true`.

What it makes: `children` (name, buddy, optional birth year), `child_progress`, `child_nights`,
`child_notes`, plus the function `delete_my_family_data()`. Each parent can read and change only
their own rows, and signed-out visitors can't read anything.

## 2. Turn on email sign-in links

Authentication → Sign In / Providers → **Email**: on. "Confirm email" can stay on; a magic link confirms the address.

Authentication → URL Configuration:

- **Site URL**: the live address, for example `https://dotbit.app`
- **Redirect URLs**: add every address the app runs at, each ending in `/parent`:
  - `https://dotbit.app/parent` (the real domain, once there is one)
  - `https://dotbit-supabase.replit.app/parent` (the current Replit address)
  - `http://localhost:5173/parent` (local development)

A sign-in link only works if its address is on this list.

## 3. Send email from your own address (before launch)

Supabase's built-in email sender is for testing. It sends only a few emails an hour, and only to
team members' addresses. Before launch, set up your own SMTP under Authentication → Emails → SMTP Settings
(Resend, Postmark or SES all work), and then raise the email rate limit under Authentication → Rate Limits.

Edit the "Magic Link" email template under Authentication → Emails so it sounds like DOTBIT, for example:

> Subject: Your DOTBIT sign-in link
>
> Tap to sign in and see how tonight went: {{ .ConfirmationURL }}
> If you didn't ask for this, you can ignore this email.

## Checking the security rules on your own computer (optional)

`artifacts/prism-studio/src/account/rls-check.sql` runs 22 checks against the migration: one parent
can't see, change, take over or delete another parent's children, and signed-out visitors get
nothing. It needs a local Postgres and a throwaway database. **Never run it against the real project:
it creates roles and test rows.**

```sh
createdb dotbit_rls_check
psql -d dotbit_rls_check -f artifacts/prism-studio/src/account/rls-check.stub.sql   # fake auth schema + roles
psql -d dotbit_rls_check -f supabase/migrations/20261224_dotbit_families.sql
psql -d dotbit_rls_check -f artifacts/prism-studio/src/account/rls-check.sql        # every line should say OK
dropdb dotbit_rls_check
psql -d postgres -c "drop role anon; drop role authenticated;"
```

## How sync behaves

- The device always plays from its own save. Signed in, every change is copied to the account
  in the background, and opening a page pulls the family.
- Nights and notes are only ever added. For each skill, the copy that saw the child most recently wins.
- Deleting a child on one device deletes them everywhere. "Delete all our data" on the dashboard
  wipes the account's rows and the device's save.
- If a different parent signs in on a shared device, the device shows that parent's family.
  The first parent's children stay safe in the first parent's account.
