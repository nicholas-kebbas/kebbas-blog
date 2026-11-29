# Lost Atlas accounts and progress

## Release status

The app contains a browser account flow, a private progress view, and a database migration. Accounts are **not available until a Supabase project, the migration, public environment variables, and email delivery are configured and verified**. A successful static build or passing local database test does not establish that hosted sign-up, password recovery, or cloud sync works.

The existing Astro site stays static. Supabase Auth owns credentials and sessions; PostgreSQL owns progress and enforces account access. No custom password storage, service-role key, server credential, or user email is needed in the gameplay tables.

## What is recorded

`atlas_progress_events` is an append-only journal. Each event stores:

- Account UUID and event UUID.
- Expedition UUID and zero-based round index, from 0 through 24 (current games use at most five rounds).
- Playable destination ID.
- `visit` after a world successfully opens, or `guess` after the answer is locked.
- Chosen destination ID for a guess.
- Browser event time and an independent server receipt time.

A visit means the world opened; it does not mean the player explored every part of it. Correctness is derived by comparing the chosen destination with the visited destination. There is no editable `correct` flag or submitted score. An expedition groups rounds; it can be unfinished.

`atlas_destinations` is a public, read-only catalogue containing only IDs and playable flags. The migration currently includes all 73 answer choices and 18 playable worlds. Future scene releases must add a reviewed catalogue migration before enabling cloud tracking for a new playable destination. Previously valid destinations must remain available for historical progress.

This is casual personal progress. World answers are available in the browser and players can fabricate their own event submissions. This release makes no anti-cheat or competitive leaderboard claim.

### Spoiler-safe progress

Visits count toward the aggregate explored total, but collection cards remain identical and uncharted until a correct match. They do not expose an unmatched city's name, game, visit marker, dates or individual attempt counts. Collection filters distinguish unmatched and matched places, not visited and unvisited ones. Recent expedition rows and skipped-round summaries with no guess conceal the destination and game; ordinary submitted-guess reveals still work. This is presentation-only: existing guest/account events and progress are preserved.

## Access and consistency

- Unauthenticated requests cannot read or write progress.
- Authenticated users can select and insert only rows where `user_id = auth.uid()`.
- Clients have no update or delete privileges, and no permission to submit `received_at`.
- One initial visit and one final guess are allowed per account, expedition, and round. Existing records win when the client retries.
- An event UUID cannot be replayed into another round for the same account.
- A foreign key requires guesses to reference an existing visit for the same account, expedition, round, and city.
- A `SECURITY INVOKER` trigger checks that the guess time is at or after the visit time. Its query uses the caller's existing read policy; it does not elevate privileges.
- Destination foreign keys reject unknown answers and unbuilt visited destinations. Round indices and timestamps are bounded.
- Deleting a Supabase Auth user cascades to that user's progress. There is no browser account-deletion feature in this release; the owner can handle a verified deletion request through the provider dashboard.

The client sends visits before guesses, in batches of at most 100 rows, with `ignoreDuplicates: true`. It reconciles existing remote events before writes and reads the authoritative account journal afterward. It does not blindly retry a failed write; a later sync reconciles first. Every write batch checks that the signed-in account is still the one selected by the UI. RLS remains the actual authorization boundary even if browser state is changed.

Cloud reads are paginated beyond Supabase's default response limit. The view fails explicitly at 100,000 events instead of presenting truncated results as a complete collection. This is an operational guard, not a published progress retention policy.

Device-only play remains available. Moving a guest journal into an account is an explicit UI action; signing in alone must not silently attach a shared browser's guest play to a person. Account cache storage must be kept separate by account ID and cleared from the visible UI on sign-out.

## Owner setup

No hosted project, account, integration, email sender, paid service, or credential was provisioned as part of preparing this code.

1. Select or create the Supabase project intended for Lost Atlas using the owner's account. Review its plan and limits before provisioning; do not use a Housing Alpha project or credentials.
2. Apply `supabase/migrations/202611290001_atlas_progress.sql` once with the provider's SQL editor or the project's existing migration workflow. The script runs in one transaction and intentionally does not overwrite an existing installation.
3. Keep email/password sign-in enabled and email confirmation enabled. Set a minimum password length of 12 in provider settings, matching the UI. Choose appropriate provider rate limits. Do not disable confirmation to work around email-delivery failures.
4. Configure a production email sender through Supabase's custom SMTP settings. Keep its private credentials only in Supabase/provider settings. Verify the sender's required domain records through the provider's normal setup process.
5. Set the Auth Site URL to `https://kebbas.com`. Allow the exact redirect `https://kebbas.com/atlas/progress/`. If using a controlled development or preview environment, add its exact `/atlas/progress/` URL separately; do not add an unrestricted production wildcard.
6. Configure these **public** build variables in the existing `kebbas-blog` Vercel project and corresponding local environment:

   ```text
   PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   Use the current publishable key. The client deliberately rejects secret keys and legacy JWT-form keys. Never put a database password, secret/service-role key, SMTP password, or management access token in any `PUBLIC_` variable. Public values are embedded in the static bundle and cannot serve as an authorization boundary.

7. Run the hosted acceptance checks below on a controlled preview using the real provider, then deploy the tested commit with those same settings. A static deployment must be rebuilt after changing public configuration. Without valid public configuration the app keeps the cloud account controls unavailable.

### Email readiness matters

Supabase's built-in email sender is for development. The documentation checked on November 29, 2026 says it sends only to addresses on the project's team and is currently limited to two messages per hour. Public sign-up and password recovery therefore require an appropriate custom SMTP sender. Merely adding Supabase URL/key variables will not solve email readiness. [Supabase SMTP guidance](https://supabase.com/docs/guides/auth/auth-smtp)

## Browser authentication

`src/lib/atlas-cloud.ts` lazily loads the official `@supabase/supabase-js` SDK only when configured. It uses the supported browser-only implicit flow. The SDK detects the confirmation/recovery fragment, stores and refreshes the session, and removes the token-bearing hash after initialization. The application must never log, retain, screenshot, or forward authentication URLs or session tokens. A recovery notification is captured immediately during SDK initialization so lazy loading cannot lose the `PASSWORD_RECOVERY` event. [Supabase implicit flow](https://supabase.com/docs/guides/auth/sessions/implicit-flow)

The page registers its auth listener before requesting the current user. Callback handlers must stay synchronous; queue any subsequent SDK work outside the callback to avoid an SDK auth lock. The service uses the verified `getUser()` request for account identity; progress calls are also checked by PostgreSQL RLS. Sign-out uses the SDK's local scope and signs out this browser, leaving other devices' sessions alone. [Supabase auth event reference](https://supabase.com/docs/reference/javascript/auth-onauthstatechange)

Signup, confirmation, sign-in, password-reset request, password update, and sign-out use official SDK methods. Confirmation and reset redirects are fixed to the current origin's `/atlas/progress/`; no user-supplied return URL is accepted. The UI should use a generic reset-request success message, without claiming a given email has an account. [Supabase password flows](https://supabase.com/docs/guides/auth/passwords), [redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls)

## Verification

### Local database check — performed

The reproducible suite runs the actual SQL migration in PostgreSQL compiled to WASM, using PGlite in an isolated temporary dependency directory:

```sh
npm install --prefix /tmp/lost-atlas-sql-check --no-audit --no-fund @electric-sql/pglite
PGLITE_MODULE=/tmp/lost-atlas-sql-check/node_modules/@electric-sql/pglite/dist/index.js node supabase/tests/atlas-progress.mjs
```

Fourteen checks passed on November 29, 2026:

- Catalogue parity with the client.
- Own-account visit storage and server receipt.
- Missing/mismatched visit rejection.
- Guess chronology.
- Unknown/unplayable destination rejection.
- Round bounds, UUID validity, future-time bounds, and parity with the model round limit.
- Idempotent duplicate writes and wrong-to-correct overwrite prevention.
- Event-ID replay rejection.
- Update, delete, and forged receipt rejection.
- Cross-account read/write isolation.
- Anonymous access denial.
- Auth-user deletion cascade limited to the deleted account.

The suite stubs only Supabase's `auth.users` table and the `auth.uid()` claim lookup. It tests PostgreSQL grants, constraints, triggers, and RLS. It does **not** test hosted JWT verification, the PostgREST API, SMTP delivery, or browser auth recovery.

### Cloud service checks — performed

`node --test supabase/tests/atlas-cloud.test.ts` passes four focused SDK-boundary tests: shortened provider pages, visit-before-guess writes and authoritative retry reconciliation, account mismatch and uncertain-write handling, and recovery notification delivery across lazy initialization/sign-out. These use a fake SDK to exercise client control flow and do not replace hosted acceptance.

### Hosted acceptance — required before declaring accounts ready

Use dedicated test accounts and remove them afterward. Do not put real credentials, personal emails, tokens, or private progress in repository test evidence.

1. Create account A with email confirmation required. Verify the email arrives and the link opens `/atlas/progress/` with no token left in the address bar.
2. Sign in, open one world, exit without guessing, and verify it appears as seen but unmatched. Guess incorrectly in a second round; verify it stays unmatched. Correctly match a city; verify it is marked matched.
3. Reload and sign in on a second browser. Confirm cloud progress agrees, including an unfinished expedition.
4. Sign out. Confirm the visible private collection clears. Sign in as account B and verify A's events are inaccessible. With B's session, attempt an API read/insert using A's user ID and verify denial or an empty read.
5. Import a guest journal explicitly, then repeat the import and retry a completed round. Confirm counts do not increase and an earlier wrong guess cannot be replaced.
6. Request a password reset. Verify delivery, recovery form activation, successful password update, token-fragment removal, and sign-in with the new password. Expired links must show a useful error.
7. Simulate an offline or failed sync. Confirm the UI labels the unsynced state and keeps the device copy; reconnect and reconcile without duplicate progress.
8. Verify an account switch during a pending sync cannot write the old account's journal into the new account.

Keep only aggregate pass/fail evidence. Cloud account readiness remains unverified until these checks are performed.
