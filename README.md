# SIA Faculty ERP

Single-page faculty workload ERP for SIA College (`SIA_Faculty_ERP_v18.html`), backed by Supabase.

## How it works
- **Login**: username or email + password, checked by Supabase Auth (passwords are hashed). Admin signs in at `…/SIA_Faculty_ERP_v18.html#secure-admin-login`.
- **Data**: all records live in the Supabase project `ohnbkfpspzvwcdpzrjyt`. Row-level security limits what each role (admin, HOD, faculty, principal) can read or change.
- **Accounts**: created, edited and deleted by the `manage-users` Edge Function (`supabase/functions/manage-users`), which checks the caller's role on the server.
- The publishable key inside the HTML is meant to be public. Never put the `service_role` key in this repo.

## First-time import of old browser data
Sign in as admin on the browser that holds the old data → **Settings → Import browser data into Supabase**. Accounts whose old password was shorter than 8 characters get a random temporary password, downloaded once as a CSV.

## Rebuilding the backend
`supabase/` holds the Edge Function source. The database schema and policies were applied as the migration `sia_erp_schema_and_rls`.
