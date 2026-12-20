# Nib Admin Dashboard

This is the first-stage admin control plane for Nib. It uses Supabase email magic links and database-enforced roles. It never uses a Supabase `service_role` key in browser code.

## What works in this stage

- Invite-only team sign-in; accounts not assigned an admin/developer role are denied.
- Admins and developers can inspect opted-in installation IDs, app version, platform, last-seen time, consent state, and the action audit queue.
- Admins can add/remove team roles after the person has been invited to Supabase Auth. The database prevents removing or demoting the last admin.
- The UI can queue only constrained request types: minimum version, a small allowlist of feature flags, two predefined repair requests, or a consent-gated diagnostics request. Database constraints reject arbitrary scripts, commands, URLs, and unknown payload fields.
- Users connect their email account in Nib Settings → General. Nib stores its auth refresh token encrypted with Windows secure storage. Support data is sent only after the user separately enables explicit consent.
- The client sends an account UUID, per-installation UUID, app version, platform, last-seen time, and aggregated daily feature counts only while consent is enabled. Diagnostics require a separate per-request confirmation and contain only local error-category counts and version metadata.
- The schema reserves privacy-minimized daily feature counts and diagnostic error codes. It does not collect notes, clipboard contents, calendar details, audio, API keys, OAuth tokens, or raw crash logs.
- Users can revoke telemetry through a database function that disables future reporting, removes stored usage and diagnostic rows, and cancels queued support actions for that installation.

## Important limitation

Installations appear only after a user connects an email account and explicitly opts in on that PC. Admin actions are claimed by opted-in online clients, expire for retry if a client crashes, and are acknowledged in the audit table. Repairs are fixed local operations only; there is no remote shell, arbitrary patch, or file access. Required updates use the existing packaged `electron-updater` release channel and its artifact hash checks. This repository does not configure an Authenticode signing certificate, so do not describe the current installer as publisher-signed.

## Setup

1. Create a Supabase project. In **Authentication → URL Configuration**, set the dashboard Site URL and add both the HTTPS dashboard URL and `http://127.0.0.1:47821/nib/auth/callback` to the allowed redirect URLs. Configure email magic links and allow email sign-ups.
2. In **SQL Editor**, run [`supabase/admin-schema.sql`](supabase/admin-schema.sql).
3. Invite the first admin through Supabase Auth, then run the bootstrap `INSERT` at the bottom of the SQL file with that invited account’s email.
4. Put the project URL and its **public anon/publishable key** in both `admin-config.js` and `support-config.js`. Never use the `service_role` key. The anon key is intended to be public; RLS and team membership provide authorization.
5. Host this folder on an HTTPS static host (for example, GitHub Pages or another static host). Do not open the page as a `file://` URL. If using a self-hosted Supabase URL, adjust the page CSP `connect-src` to that exact HTTPS origin.
6. To add a teammate, invite them in Supabase Auth first. Once they have an account, an admin can enter their Supabase user UUID in **Team access** and grant `developer` or `admin`.

The dashboard cannot create team accounts from the browser; invite team members through Supabase Auth, then assign their existing user UUID in the dashboard. End users can create their own Nib email account inside the app; that alone does not enable telemetry or remote actions.

## Safe operations

Action records are audit-logged and restricted by SQL payload checks:

- **Require update:** stores a minimum semantic version. Packaged Nib clients check the configured official release channel and use `electron-updater` artifact hash verification. Current builds are not configured with an Authenticode signing certificate.
- **Feature flag:** accepts only `calendar.google`, `screen.ocr`, `voice.memo`, and `ai.chat`.
- **Repair:** accepts only `retry_calendar_sync` or `refresh_app_state`.
- **Diagnostics:** prompts the user each time and sends only bounded error categories/counts, never raw logs.

Actions run only on opted-in, online installations. They cannot run shell commands, arbitrary code, or patches.

## File map

- `admin-dashboard.html` — dashboard layout and login/operation panels.
- `admin-dashboard.css` — responsive graphite operations-console styling.
- `admin-dashboard.js` — Supabase magic-link session, team-role checks, read views, team management, and allowlisted action queue.
- `admin-config.js` — project URL and public anon key placeholders; never put service credentials here.
- `support-config.js` — Nib-side Supabase project URL and public anon-key placeholders.
- `admin-support.js` — email-link user accounts, encrypted sessions, per-installation IDs, opt-in uploads, action allowlisting and acknowledgements.
- `main.js` — initializes the support client, local auth callback, installation sync, action handling, notifications, and feature gates.
- `preload.js` — exposes the limited account and feature-control APIs to trusted renderer pages.
- `server.js` — routes the desktop email-link callback through the existing localhost service.
- `settings.html` — account sign-in, explicit consent, disconnect, and status UI.
- `index.html` — records aggregate feature-tab usage and checks selected feature controls.
- `supabase/admin-schema.sql` — tables, constraints, role checks, row-level security policies, telemetry revocation and leased action RPCs.
- `test/admin-support.test.js` — opt-in reporting, action validation, and revocation-persistence tests.
- `PRIVACY.md` — user-facing summary of optional support data and controls.
- `README-ADMIN-DASHBOARD.md` — setup, limitations, and this file map.

## Deployment checklist

1. Add the values from `support-config.js` to the packaged build only after setting up the Supabase project and callback allowlist.
2. Run the updated `supabase/admin-schema.sql` in the project (it is safe to re-run for the added lease column and functions).
3. Build and install a packaged Nib release; source builds cannot install required updates.
4. Test with a normal end-user account, a developer, an admin, an opted-out PC, and an unauthenticated request before deploying broadly.
