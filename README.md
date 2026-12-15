# Faculty Workload and Development

A web-based ERP that tracks teaching workload, approvals and academic development for college faculty. It replaces paper registers and scattered spreadsheets with one system for the Administrator, Heads of Department, Faculty and Principal.

**Live app:** https://esakki-2008.github.io/SIA-Faculty-ERP/

## Project team

| Role | Name |
|---|---|
| Developer | Esakki Raja Salaikumar |
| Developer | Anushka Prakash Bhoir |
| Developer | Prachi Karn |
| Mentor | Mamta Ramesh Devre |

## Screenshots

All screenshots use fictional sample data.

| Administrator dashboard | Extra lecture requests | UGC CAS tracker |
|---|---|---|
| ![Dashboard](docs/screenshots/overview.png) | ![Requests](docs/screenshots/requests.png) | ![CAS](docs/screenshots/cas.png) |

## Features

- **Workload calculation.** Credits become weekly hours automatically, with absence shortfalls carried forward to the next week.
- **Lecture register and substitutions.** Credit goes to the teacher who actually takes the class.
- **Approval chain.** Extra-payment requests, lecture-permission requests and leave follow Faculty → HOD → Admin. Lecture permissions are checked for timetable and class clashes.
- **Development activities.** Faculty log FDPs, conferences and similar activities with a certificate; the HOD or Principal reviews them.
- **Academic record.** Workshops attended or conducted, research papers (journal, indexing, DOI), and subjects taught by academic year.
- **UGC CAS tab.** A promotion tracker, the rules for each step and an 18-item document checklist.
- **Reports, audit log and CSV import** for faculty accounts, departments and subjects.
- **Responsive layout** that works on phones and desktops.

## Workload rules

| Rule | Detail |
|---|---|
| Credits to hours | Theory: 1 hour per credit. Practical: 2 hours per credit, per batch. Tutorial: set by the Admin (default 2). |
| Weekly base | 16 hours per teacher per week. |
| Carry-forward | Hours missed through absence are added to the next week's target (16 + carry). Hours above the target clear the carry first. |
| Payment | Pay = the lower of extra hours taught and extra hours approved, multiplied by the hourly rate. |

Worked example: a teacher misses 2 hours in week 1, so the week 2 target is 18. Teaching 20 hours recovers the 2 hours and leaves 2 extra hours. If 1 extra hour is approved, 1 hour is paid.

## Roles

| Role | Access |
|---|---|
| Administrator | Accounts, departments, subjects, rates and settings; workload; final approvals; audit log. |
| Head of Department | Faculty in own programmes; lectures and substitutions; first approval of requests and leave; development review. |
| Faculty | Own workload, lectures, requests, leave, development and academic record. |
| Principal | Read-only view of workload, requests and reports; development review. |

## Architecture

```
Browser (index.html: HTML, CSS, JavaScript, hosted on GitHub Pages)
        │  HTTPS
        ▼
Supabase
  ├─ Auth            sign-in, sessions, hashed passwords
  ├─ Postgres        tables with row-level security per role
  └─ Edge Function   manage-users: create, edit and delete accounts
                     after checking the caller's role on the server
```

- **Frontend:** a single static page, no build step.
- **Login:** username or email plus password, resolved through Supabase Auth. The Administrator signs in at `/#secure-admin-login`.
- **Access control:** enforced by row-level security in the database, not only hidden on screen.

## Repository layout

```
index.html                         the whole web app
supabase/functions/manage-users/   Edge Function source (TypeScript)
supabase/records.sql               table and policies for Academic record and UGC CAS
docs/screenshots/                  README images (sample data)
```

## Setup

1. Create a Supabase project and apply the database schema and row-level-security policies (the schema is not included in this repository).
2. Deploy the `manage-users` Edge Function from `supabase/functions/manage-users`.
3. Run `supabase/records.sql` once in the Supabase SQL Editor. It is safe to run again. Until it is run, the Academic record page shows a notice and the rest of the app works.
4. Put your project URL and **publishable** key in `index.html`. The publishable key is meant to be public.
5. Host the repository on GitHub Pages (Settings → Pages → Deploy from branch → `main`, `/ (root)`).
6. Sign in as Administrator and use **Settings → Import browser data into Supabase** if you are moving over old browser-stored data. Accounts whose old password was shorter than 8 characters get a random temporary password, downloaded once as a CSV.

## Security notes

- Never commit the Supabase `service_role` key or any admin password. This repository contains only the public publishable key.
- Enable leaked-password protection in the Supabase dashboard (Authentication settings).
- Account changes go through the Edge Function, which verifies the caller's role.

## UGC CAS disclaimer

The CAS rules summarise the UGC Regulations 2018 (Clause 6.4). They are a guide only. Always follow your university's latest circular. To change the rules or the document list, edit `CAS_RULES` and `CAS_DOCS` in `index.html`.

## Future scope

These are ideas, not built features: email or SMS alerts for approvals, Excel and PDF export of reports, timetable and attendance import, and two-factor sign-in.
