# Architecture and verification

The test results below were recorded in the original project documentation; they are not a fresh test run for the repository cleanup.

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

[Print rules](../server/domain.ts) and [society rules](../server/society.ts) compute visibility, validation and rehearsal status. [Use cases](../server/service.ts) operate through identity, transfer and byte interfaces. [PostgreSQL storage](../server/store.ts) locks one demo row for a transaction, keeping permission checks, hashes and run creation consistent. Each task has its own revision. Repeated sharing of the same original and repeated current exports reuse evidence. Changing a linked record or assignment invalidates only dependent evidence. A print lesson uses an independent edit version to reject stale edits while preserving a valid pack. Earlier notes and drafts are hidden from Dev if the original source revision is no longer accessible. Immutable poster bytes are deduplicated by hash. Private originals and club copies have distinct IDs scoped to the demo.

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
