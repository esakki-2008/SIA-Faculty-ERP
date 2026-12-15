# SIA Faculty ERP

Single-page faculty workload ERP for SIA College (`index.html`), backed by Supabase.

## How it works
- **Login**: username or email + password, checked by Supabase Auth (passwords are hashed). Admin signs in at `…/#secure-admin-login`.
- **Data**: all records live in the Supabase project `ohnbkfpspzvwcdpzrjyt`. Row-level security limits what each role (admin, HOD, faculty, principal) can read or change.
- **Accounts**: created, edited and deleted by the `manage-users` Edge Function (`supabase/functions/manage-users`), which checks the caller's role on the server.
- The publishable key inside the HTML is meant to be public. Never put the `service_role` key in this repo.

## First-time import of old browser data
Sign in as admin on the browser that holds the old data → **Settings → Import browser data into Supabase**. Accounts whose old password was shorter than 8 characters get a random temporary password, downloaded once as a CSV.

## Rebuilding the backend
`supabase/` holds the Edge Function source. The database schema and policies were applied as the migration `sia_erp_schema_and_rls`.

## Academic record (workshops, research papers, subjects taught)
Faculty add their own workshops (attended / conducted), research papers and subjects taught per academic year under **Academic record**. HODs (own programmes), the principal and the admin can view them read-only.
This needs one extra table. Run `supabase/records.sql` once in the Supabase SQL Editor (it is safe to run again). Until it is run, the page shows a notice and the rest of the app works as before.

### UGC CAS tab
Inside Academic record, the **UGC CAS** tab has a personal tracker (current level, qualification, date in level, and the date the service requirement is met), the promotion rules for each step, and an 18-item document checklist. It uses the same `records` table, so no extra SQL is needed. The rules summarise the UGC Regulations 2018 (Clause 6.4). They are a guide only: edit `CAS_RULES` and `CAS_DOCS` in `index.html` if your university or the UGC changes them.
