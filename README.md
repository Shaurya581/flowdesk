# FlowDesk

FlowDesk is a single-organization request workspace built with Next.js App Router, TypeScript, Tailwind, Lucide, Supabase Auth and PostgreSQL. Creators own their requests. Reviewers share the submitted queue and see their own decisions.

## Run locally

Use Node.js 24 and npm. Run `npm ci`, copy `.env.example` to `.env.local`, then configure Supabase as described below. Run `npm run dev` and open http://localhost:3000. Without a connection, the sign-in screen displays setup status and protected operations remain unavailable.

Run `npm run typecheck`, `npm test` and `npm run build`. Use `npm start` to serve the production build. The database tests create a temporary PostgreSQL cluster with a private Unix socket. Install PostgreSQL server binaries on PATH or set PGBIN to their directory. The database suite reports a skip when initdb is unavailable.

## Connect Supabase

### 1. Select the project and apply the migration

Use a dedicated FlowDesk project. The migration creates a profile for every existing Auth user as well as future signups. In the project settings, enable the Data API with the `public` schema exposed. Keep `auth` and `flowdesk_private` outside the exposed schemas.

In the project's SQL Editor, run the complete [20261218000100_flowdesk.sql](supabase/migrations/20261218000100_flowdesk.sql) once, before registration. This is the only migration. It creates the tables, signup trigger, backfill, policies, grants and transactional write functions together. The file is intended for a fresh database and is not repeatable. If objects already exist, inspect the existing schema and migration history before proceeding.

To verify installation, run this read-only query in SQL Editor:

```sql
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, p.policyname, p.cmd, p.roles
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policies p on p.schemaname = n.nspname and p.tablename = c.relname
where (n.nspname, c.relname) in (
  ('public','profiles'), ('public','requests'), ('public','reviews'),
  ('flowdesk_private','extraction_usage')
)
order by 1, 2;
```

Expect four rows with RLS enabled. The three public tables each have one authenticated SELECT policy. The private quota table has no policies. SQL Editor runs with elevated privileges, so use signed-in app accounts for the visibility checks in step 6.

### 2. Configure the environment

Copy the Project URL and publishable key for **the same project** from its Connect dialog or API settings. If you have not created `.env.local`, copy [the environment template](.env.example) to that filename in the project root. It is ignored by Git. Fill in these two values locally:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project API origin, typically `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key starting with `sb_publishable_` |

These are the only Supabase runtime settings read by FlowDesk. Treat every `NEXT_PUBLIC_` value as public. Keep secret keys, legacy service-role JWTs, database passwords and dashboard tokens out of these fields and out of chat. The application performs privileged setup through SQL Editor. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

Assisted entry is optional. To enable it, set server-side `LLM_API_KEY` and `LLM_MODEL`. Set `LLM_BASE_URL` only to override the default `https://api.openai.com/v1`. The provider must offer an OpenAI-compatible Chat Completions endpoint that accepts JSON mode and `max_completion_tokens`. Manual entry, authentication and reviews work independently of these variables. `PGBIN` is an optional local test setting.

### 3. Configure email authentication

In Authentication, enable the Email provider, new user signups and email confirmation. Under URL Configuration, set **Site URL** to the exact app origin, e.g. `http://localhost:3000` for local development. Use the HTTPS deployment origin for production. This implementation builds confirmation links from Site URL, so changing only the redirect allowlist will not change their destination.

In the **Confirm signup** email template, set the confirmation link to:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email">Confirm your FlowDesk account</a>
```

The app's callback verifies the token hash with Supabase, writes the session cookies and redirects to `/workspace`. An expired or invalid link returns to sign-in. For delivery to ordinary employee addresses, configure custom SMTP in Supabase Auth. The built-in mail service restricts delivery to project team addresses. [Email templates](https://supabase.com/docs/guides/auth/auth-email-templates) · [Email delivery](https://supabase.com/docs/guides/auth/auth-smtp)

### 4. Start the app and register

With Node.js 24, run `npm ci` and `npm run dev`. Open the app on the Site URL from step 3. Restart the dev server after setting environment variables. For Vercel, set the same variables for the intended environment and rebuild.

Choose **Create an account**, register with an email address you control and follow the confirmation email. Registration sends a display name. The database assigns the initial Creator role. Password sign-in calls Supabase Auth. On protected requests the server verifies the cookie-backed identity using `auth.getUser()` and reads the role from that user's profile. Proxy refreshes session cookies. Sign-out ends the local session. [Auth actions](app/login/actions.ts) · [Callback](app/auth/confirm/route.ts) · [Server identity lookup](lib/supabase.ts) · [Session refresh](proxy.ts)

### 5. Provision the first Reviewer

Have the designated Reviewer register and confirm their email. As a project administrator, open **Authentication → Users**, verify the intended person's email and copy their user UUID. In SQL Editor in the same project, replace both placeholders below. The update requires the UUID, matching confirmed email and current Creator role.

```sql
update public.profiles as p
set role = 'Reviewer'
from auth.users as u
where u.id = p.id
  and u.id = '<verified-user-uuid>'::uuid
  and lower(u.email) = lower('<verified-email-address>')
  and u.email_confirmed_at is not null
  and p.role = 'Creator'
returning p.id, u.email, p.role;
```

Expect one row with the intended identity and role. If it returns zero rows, check the selected project, UUID, confirmed email and current role. Have the Reviewer reload the workspace. They should see Pending reviews and Review history. Ordinary accounts have no profile-update grant. Signup metadata cannot promote a user.

### 6. Verify access with real accounts

| Table and policy | Effective access for app users |
|---|---|
| `profiles.read_my_profile` | Each authenticated user reads only their own profile. |
| `requests.read_visible_requests` | A Creator reads their own requests. A Reviewer reads every Submitted request in the organization and requests they personally decided. |
| `reviews.read_visible_reviews` | Within visible requests, the request owner and the deciding Reviewer can read the decision and comment. |
| `flowdesk_private.extraction_usage` | No direct reads or writes by app users. A restricted database function consumes the signed-in Creator's quota. |

Anonymous users have no FlowDesk table grants. Authenticated users have SELECT on the three public tables. Writes go through `save_draft`, `transition_request` or `claim_extraction`, which derive identity from `auth.uid()` and check the stored role. The transition function locks the request row and commits the decision and review together.

Use separate browser sessions for Creator A, Creator B and the Reviewer. Save a draft as A and reload. B should be unable to open its detail URL, and the Reviewer should see it only after submission. Approve with a comment and refresh both sessions. A should see the decision, the queue should lose the item and the Reviewer should see it in personal history. A second Reviewer should see neither that completed item nor its comment. Sign out and revisit `/workspace` to check the sign-in redirect. With Supabase configured, signed-out `GET /api/requests` should return HTTP 401.

The local database tests exercise real PostgreSQL grants, RLS, role checks and concurrency using isolated test identities. Email delivery, hosted Auth cookie refresh, and hosted Data API permissions require this project's live verification. [Database integration tests](tests/database.test.mjs)

## Architecture and data

App Router renders the workspace from RLS-filtered queries using the signed-in user's Supabase session. Proxy refreshes sessions. Route Handlers verify identity and the stored role, validate inputs with Zod, and call restricted database functions for writes.

- **profiles** stores the authenticated user ID, server-managed role and display name.
- **requests** stores the owner UUID and name at creation, title, description, category, priority, status and timestamps including submitted_at.
- **reviews** stores one decision per request, reviewer, optional comment and decision time.
- A private quota table stores extraction counts. The app requires no service-role key. Database grants, RLS and transactional functions enforce ownership, permitted history and role checks.

Requests start as Draft. Creators may submit or cancel a draft and cancel a submitted request. Reviewers may approve or reject a submitted request. Row locks serialize competing decisions and the review record is committed atomically with the status change. Terminal requests are read-only.

## HTTP API

All endpoints use authenticated session cookies. Write JSON with Content-Type application/json. A successful response contains success and data. Errors contain success=false and error.code and error.message.

| Method and path | Input and result |
|---|---|
| POST /api/requests | Title (3–120), description (10–2000), category and priority. Returns a saved Draft. |
| GET /api/requests | Optional status and 1-based page. Returns items, total and page, with up to 25 items. |
| GET /api/requests/[id] | Returns one visible request. |
| PATCH /api/requests/[id] | Replaces the four editable fields of an owned Draft. |
| POST /api/requests/[id]/submit or /cancel | Empty object. Applies the Creator action. |
| POST /api/requests/[id]/approve or /reject | Optional comment up to 2000 characters. Applies a review decision. |
| POST /api/ai/extract | Description of 10–2000 characters. Returns validated editable fields. |

Supported categories are IT Equipment, Software, Finance, Operations and Other. Priority is Low, Medium or High. Role, owner and status cannot be supplied when saving a draft. Typical failures include 401 for a missing session, 403 for a forbidden action, 404 for an inaccessible record, 409 for a conflicting transition, 422 for invalid input and 429 for exhausted extraction quota.

## Assumptions and design decisions

- **One organization.** All Reviewers share the Submitted queue. Supporting several organizations would require tenant membership throughout the policies.
- **Roles are assigned by an administrator.** Public registration always creates a Creator. A project administrator promotes Reviewers through SQL, so no one can choose or change their own role.
- **Review history is personal.** A Reviewer sees the queue plus the requests they decided. Approved, Rejected and Total reviewed count that same history.
- **Drafts must be valid.** Saving a draft applies the same field rules as submission, as the requirements specify.
- **Fixed categories.** The requirements name only IT Equipment. Software, Finance, Operations and Other were added to cover common requests.
- **Submission time is stored separately.** `submitted_at` keeps the queue date accurate after a decision changes `updated_at`.
- **Workflow rules are checked twice.** `validateStatusTransition` gives clear errors in the API, and the database function checks again under a row lock so simultaneous actions produce one winner.
- **Suggestions are never saved automatically.** Assisted entry only fills the form. The Creator edits the fields and chooses Save draft. Each Creator can make 10 extraction calls per hour.

## Deploy

Import the project into Vercel using its Next.js preset, configure the same environment variables, apply the migration to the target Supabase project and set its Site URL to the deployment origin. After deployment, use two Creator accounts and an administratively provisioned Reviewer to check submission, isolation, a decision, refresh persistence and personal history. Check the configured provider with a non-sensitive description.
