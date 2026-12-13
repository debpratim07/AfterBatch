AWS integration was unsuccessful. Account restrictions prevented us from deploying the required AWS services. Following mentor guidance, we chose an alternative stack. No AWS service is live in this build. The AWS architecture below is a proposed migration plan.

**Actual stack** — TypeScript, React 19, Vite 8, Node.js and PostgreSQL. The verified local build uses embedded PostgreSQL (PGlite).

**Deployment status** — Runs locally. No public URL. Vercel and a fresh Neon database are deployment targets. Neither has been provisioned or verified.

# AfterBatch

**AWS CodeQuest · Track 7 · Handover Vault**

If the seniors graduated today, what could the next team still do?

Ink & Tide Design Society has three responsibilities to hand over. Mira can see everything. Dev can prepare a venue request, but a private delivery note and printer brief stand in the way of two other tasks. AfterBatch shows exactly which resources are missing, who can share them and what Dev has actually done.

## Run locally

Use Node.js 22.13 or later and npm. Development was tested on Windows with Node 26.15. Start from the repository root. A normal first dependency install needs registry access. Local startup needs no credentials or cloud services.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open http://127.0.0.1:5173. Allow a few seconds for the initial database startup. Local data stays in the ignored `.data/` directory. Run one development server per database directory. The production preview uses its own `.cache/preview-db/` database. Keep local servers on loopback.

## Try the society handover

Use fictional text only. Open the demo role menu beside the portrait and choose **Fresh demo** to start an independent society in the current tab. Returning to an older print-only demo preserves it. Choose a fresh demo for the new examples. Allow pop-ups for the incoming tab.

1. Start as Mira. On **Handover**, choose **Preview graduation** or the illustration between Mira and Dev. In a new society, Dev retains 6 of 8 required resource links. Two tasks are blocked and one is ready. This read-only check counts each responsibility’s dependencies, including the currently approved print edition, its proof and its brief. A record used twice counts once for each task.
2. Select **Sponsor follow-up**, then **Open incoming tab** in the sidebar or **Open Dev’s tab** on a phone. Dev sees a private slot without its contents. On a phone, use **Back to handover** between tasks.
3. Mira chooses **Share club copy** and confirms. Dev can now open the delivery instructions. Switch tabs to refresh or reload. Sharing only clears a blocker.
4. As Dev, read the required records, select them, write a short next step and accept responsibility. The result is **Accepted**, a personal commitment. Check **Activity** for actor, task and time.
5. Open **Workshop venue booking**. Read the room booking procedure. Try the wrong lead time, then choose Faculty coordinator and 7 days. A correct answer produces a downloadable draft marked **Rehearsed**. No booking is sent. The server checks the current procedure, including Mira’s edits to the route or lead time.
6. As Mira, find **Sponsor commitments** in **Vault**. Edit the contents and save. Return to Dev. Sponsor follow-up needs review while the venue rehearsal stays current. Open evidence history to see the earlier revisions.
7. Try your own task. Create a club text record in **Vault**, then choose **Handover → New task**. Enter a title, Dev’s role and instructions, select at least one record and save. Reload, open the incoming tab and accept a note. Private records need a club copy first. Sharing replaces the chosen dependency across all its linked responsibilities while keeping the original private.

## Reprint Monsoon Press Fest

Open the print task from Handover.

1. Start as Mira, the outgoing demo lead. Open **Printer brief** to see 120 copies and the fictional vendor. Inspect the signed proof for v2. **Preview graduation** shows what Dev will retain without changing any grant.
2. From the preview choose **Open incoming tab**. Allow the pop-up. Dev can inspect the club posters and approval but cannot open the brief. Keep both tabs open.
3. In Mira’s tab select **Share with design leads** and confirm. The private original remains available only to Mira. The shared copy belongs to the club. The task still needs a rehearsal.
4. Return to Dev’s tab. Switching focus refreshes access. Reload if needed. Open the brief and approval. Try **Select v3** and **Create print pack**. The approval mismatch prevents export. Select v2 instead and create the pack.
5. Inspect the ZIP. It contains one original PNG, the current club brief and its matching approval text. **History** shows the run time, actor, revision and SHA-256 checksums. No print order is sent.
6. In Mira’s tab use **Change approval** and approve v3. Dev must rehearse again. The old run stays in history. A refreshed Dev tab can create the v3 pack.
7. **Edit or duplicate task → Duplicate task** creates an independent job with its own name, successor title, note, private brief and approval. Use the three-dot menu to update the note, role or brief. Use fictional details only. A changed brief or role requires sharing again. **Fresh demo** starts a separate workspace in the current tab.

## Actual architecture and local verification

```mermaid
flowchart LR
  M[Mira tab] --> UI[React and Vite]
  D[Dev tab] --> UI
  UI -->|POST /api/transfer| H[Node HTTP handler]
  H --> A[Session lookup and task rules]
  A --> T[Transfer records and private files]
  T --> P[(Local PGlite)]
  A --> E[Accepted note or validated venue draft]
  A --> Z[Checked ZIP returned to Dev]
```

The browser holds a random bearer token in tab-scoped session storage. The server matches its digest to an enabled member in the correct demo. Only the outgoing session can issue a successor session. A typed role title assigns the task to the demo successor. It cannot elevate a caller. Each demo is limited to 12 print jobs, 30 other responsibilities, 80 text records, 100 membership entries and seven days of access. Closing the only management tab can lose access to that session.

The endpoint accepts same-origin JSON requests. Operations are `start`, `incoming`, `state`, `file`, `share`, `approve`, `pack`, `duplicate`, `edit`, `resource`, `publish`, `createDuty`, `updateDuty` and `complete`. It returns a JSON snapshot, session information, attachment bytes or a structured error with a code and message. A stale task revision returns HTTP 409. Protected content never has a static brief URL. File responses use private, no-store caching.

[Print rules](server/domain.ts) and [society rules](server/society.ts) compute visibility, validation and rehearsal status. [Use cases](server/service.ts) operate through identity, transfer and byte interfaces. [PostgreSQL storage](server/store.ts) locks one demo row for a transaction, keeping permission checks, hashes and run creation consistent. Each task has its own revision. Repeated sharing of the same original and repeated current exports reuse evidence. Changing a linked record or assignment invalidates only dependent evidence. A print lesson uses an independent edit version to reject stale edits while preserving a valid pack. Earlier notes and drafts are hidden from Dev if the original source revision is no longer accessible. Immutable poster bytes are deduplicated by hash. Private originals and club copies have distinct IDs scoped to the demo.

## Verification

```powershell
npm run typecheck
npm test
npm run build
npm run check:deploy
$env:AFTERBATCH_TEST = "1"
npm run preview -- --host 127.0.0.1 --port 4187 --strictPort
```

This uses a separate `.cache/society-qa/` database. Never run two servers against the same embedded database. When the ordinary preview on 4173 is already active on a different database, add `--bypass-lock` to the isolated preview command. Restart the test preview after server changes. With the preview still running, use a second PowerShell terminal with Chrome installed.

```powershell
$env:TEST_ORIGIN = "http://127.0.0.1:4187"
npm run test:browser
```

The browser tests default to the dev server on port 5173 if the test origin is unset.

- Local typecheck, production build and local deployment-entry checks passed. Vite warned about two Lucide client directives during the client build.
- Four backend tests passed. The same handover behavior ran against local PGlite, the pg pool with an embedded transport, and an offline private-object double. The suite checks denied reads and writes, stale revisions, repeated submissions, cross-demo isolation, ZIP hashes, successor access after disabling Mira, independent jobs and restart persistence.
- Ten Chrome tests passed against the local production preview. Graduation preview checks cover 1920 × 1080, 1440 × 900, 1366 × 768, 1024 × 768, 768 × 1024, 390 × 844, 375 × 812 and 360 × 800, including read-only behavior, keyboard focus return, dialog bounds and reduced motion. At 1366 × 768 and 390 × 844 it checks sponsor acceptance, workshop validation and scoped invalidation in two tabs. Other checks cover a new handover after reload, keyboard access, activity filtering, links to responsibilities, offline retry and intercepted 401, 403, 404, 409, 500 and 503 responses. A simulated conflict preserved unsaved text while the underlying records refreshed. Two tabs at 1440 × 960 and 390 × 844 completed both editions. The ZIPs opened and their artwork matched the original PNGs byte for byte. A separate 375 × 812 test exercised duplication, editing and switching jobs.

The transfer illustration, portraits and brand mark use original inline SVG with no external requests. Local fonts are emitted as separate files for the same-origin content security policy. The only blob previews are server-authorized print files. The deployment check rejects embedded fonts. A separate local Chrome run applied the configured policy to the built page and exercised the overview, graduation preview, vault, activity timeline and poster images. The opening animation runs once per tab session and respects reduced motion.

## Alternate deployment runbook

This is a deployment plan. The local function check verifies the built entry points, file inclusion rule and missing-database refusal. Hosted authentication, connectivity, limits and persistence still require a live test.

**Proposed alternate hosting, pending authorization and verification**

```mermaid
flowchart LR
  B[Browser] --> V[Vercel static assets]
  B -->|POST /api/transfer| F[Vercel Node function]
  F -->|Pooled TLS| N[(Dedicated Neon PostgreSQL)]
  F --> A[Bundled original artwork]
```

1. After authorization, create a **new dedicated** Neon PostgreSQL database. Review costs and limits first. Avoid sharing any existing project. Use a TLS connection and run [001.sql](migrations/001.sql) once in its SQL editor. Alternatively supply the direct URL privately as `DATABASE_URL` to a trusted migration shell and run `npm run migrate`. The migration is idempotent. Verify tables `demos`, `files` and `editions`.
2. Use a separate runtime database login with schema usage, SELECT/INSERT/UPDATE on demos and SELECT/INSERT on files and editions. Keep migration credentials separate. Configure the pooled TLS connection string as a server-only secret.
3. After publication approval, import the clean repository into a new Vercel project at repository root. Use the Vite preset, a supported Node version satisfying the package engine, `npm ci` including development dependencies, `npm run build` and output directory `dist`. [vercel.json](vercel.json) includes both PNGs with the Node function [api/transfer.ts](api/transfer.ts). The static output by itself cannot serve the API.
4. Configure `APP_ENV` for production, `FILE_STORE` for postgres and `IDENTITY_PROVIDER` for demo, all lowercase. Set `DATABASE_URL` to the new runtime connection. See [.env.example](.env.example) for local defaults. Keep all database settings server-side. The hosted entry rejects missing settings and cannot fall back to embedded storage.
5. Apply request throttling and usage limits before exposing a public demo. Deploy a preview first. Check the journey above in a private window, verify state after a cold start and download both ZIPs. Confirm the brief cannot be fetched from another demo. Verify the public URL on a phone over mobile data before submitting it. Retain a working deployment through the night of 16 December 2026 IST.

## Proposed AWS migration only

```mermaid
flowchart LR
  B[Browser] --> C[Proposed Cognito]
  B --> G[Proposed API Gateway]
  G --> L[Proposed Lambda adapter]
  C -->|Verified identity| L
  L --> H[Existing handlers and membership rules]
  H --> R[(Proposed RDS PostgreSQL)]
  H --> S[(Proposed private S3)]
```

Move one boundary per release with approval, provisioned infrastructure, credentials, backups, a tested cutover and rollback.

1. Restore the existing schema and data to private RDS PostgreSQL. Verify counts, hashes, row locks and restart behavior, then switch the database connection. Retain a rollback snapshot and reconcile writes before reverting.
2. Copy blobs to private S3 using demo and file IDs. Keep public access blocked, encrypt objects, restrict read/write permissions to the application prefix and verify SHA-256 before switching. [The optional storage adapter](server/s3.ts) needs a real authenticated client and composition setting. It was tested with an in-memory double only. Plan for orphan cleanup after failed transactions and retain the previous store until verified.
3. Replace fictional sessions with verified Cognito identities mapped to club memberships server-side. Check issuer, audience and expiry. Re-test role revocation and cross-club denial with synthetic users before switching. Keep demo identity isolated from real data.
4. Route the existing API through API Gateway and a Lambda event translator. Test binary responses, payload limits, latency, database pooling and redacted errors. Monitor failures and budgets. Keep the previous API route available for rollback. No proposed service has been verified on AWS.

## Scope and attribution

This is a fictional demo. The named approval is a simulated committee record, without a cryptographic signature. Two fixed posters, one designated successor and small database files keep the example bounded. There are no arbitrary uploads, real user accounts, messages, external bookings, payments or printer integrations. Expiry blocks reads but does not erase records. Schedule retention cleanup separately before wider use. The demo serializes work per evaluator and has no built-in public traffic throttling.

The team selected the product and supplied the brief. OpenAI Codex assisted with implementation, the original programmatic poster illustrations, the SVG transfer and recovery artwork, the responsive workspace redesign, design review, tests and documentation. The team should review the work before submission. No starter template was used. Both [v2](artwork/v2.png) and [v3](artwork/v3.png) were created for this entry with [the renderer](artwork/render.mjs). The included PNGs are the reference editions. Rendering again can vary with installed fonts.

Runtime dependencies are React and React DOM, pg and fflate (MIT), Lucide React (ISC), DM Sans and Manrope via Fontsource (OFL-1.1). Development uses PGlite, Playwright Test and TypeScript (Apache-2.0), Vite, tsx, Prettier, type definitions and @napi-rs/canvas (MIT). See [third-party notices](THIRD_PARTY_NOTICES.md) and [the lockfile](package-lock.json) for versions and licensing.
