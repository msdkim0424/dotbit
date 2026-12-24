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

What it makes:

- Tables: `children` (a name and a buddy, nothing else about the child), `child_progress`,
  `child_nights` and `child_notes`.
- Functions:
  - `merge_child_progress`: progress is merged on the server, skill by skill, so two devices syncing
    at once can't erase each other.
  - `delete_my_family_data`: wipes the family.
  - `delete_my_account`: deletes the parent's sign-in and everything in it.

Each parent can read and change only their own rows, and signed-out visitors can't read anything.
The migration takes back Supabase's default grants (including TRUNCATE, which ignores RLS) and grants
back only select, insert, update and delete. The server sets every time column. Sizes are capped, and a
family can have up to 10 children.

`delete_my_account` is the one function that runs with the database owner's rights, because only the
owner may delete from `auth.users`. It takes no arguments and can only reach the caller's own id.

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

`artifacts/prism-studio/src/account/rls-check.sql` runs 38 checks against the migration, with Supabase's
default grants in place:

- One parent can't see, change, take over, merge into, truncate or delete another parent's children.
- Signed-out visitors get nothing.
- Times are set by the server, and an older profile edit can't undo a newer one.
- Size limits and the 10-children limit hold.
- No birth year is kept.
- Deleting an account removes every row. It needs a local Postgres and a throwaway database. **Never run it against the real project:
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
- Every change is stamped by a clock that only moves forward. For each skill, and for a child's name
  and buddy, the later change wins, even if a device's clock is wrong. Nights and notes are only ever added.
- A session writes only to the child who sat down. If that child is removed meanwhile, the rest of the
  session is dropped, never given to a brother or sister.
- Deleting a child, or "Delete everything", takes effect on the device at once, and a sync already
  running gives way. If the account can't be reached, the deletion is sent at the next sync.
- If a different parent signs in on a shared device, the device shows that parent's family. The
  first parent's children are kept aside on the device, with anything not yet sent, including
  deletions. They go to the first parent's account the next time that parent signs in here.
- The same child played on two devices before signing in becomes one child (matched by name).
- Sign-out can also remove the family from the device (`signOut({ forgetDevice: true })`). It only
  does that once everything has reached the account.
