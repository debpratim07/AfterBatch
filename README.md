# AfterBatch

**Keep student societies running after their seniors graduate.**

AfterBatch is a handover vault that helps outgoing and incoming student leaders transfer knowledge, check access to essential resources, and rehearse responsibilities independently.

> AWS CodeQuest · Track 7 — Handover Vault

**[Live demo → afterbatch.vercel.app](https://afterbatch.vercel.app)** · [Try the handover walkthrough](docs/demo.md)

## What it does

- **Handover:** Preview what a successor retains after graduation and identify blocked responsibilities.
- **Vault:** Manage society records and share club-owned copies without exposing private originals.
- **Rehearsal:** Validate a venue-booking draft or export a print pack with the approved artwork, matching brief and approval.
- **Activity:** Track acceptance, rehearsals and revision history. Changes invalidate only affected evidence.

The fictional Ink & Tide Design Society demonstrates sponsor follow-up, workshop venue booking and a festival poster reprint. Mira is the outgoing lead; Dev is the incoming lead.

## Try AfterBatch

Open the [hosted demo](https://afterbatch.vercel.app). Use fictional details only, and allow pop-ups to open the incoming leader's tab.

### Run locally

Requires Node.js 22.13 or later and npm. No cloud credentials are needed for local development.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open **http://127.0.0.1:5173**. Use fictional details only. Open the role menu to start a fresh demo and allow pop-ups to open the incoming leader's tab. For the full journey, see the [demo walkthrough](docs/demo.md).

## Architecture

```mermaid
flowchart LR
  M[Outgoing lead] --> UI[React + Vite]
  D[Incoming lead] --> UI
  UI --> API[Node.js transfer API]
  API --> R[Access and revision rules]
  R --> DB[(Neon PostgreSQL / local PGlite)]
  R --> E[Acceptance and rehearsal evidence]
```

**Stack:** TypeScript, React, Vite, Node.js, PostgreSQL (embedded PGlite locally), Lucide and fflate.

**Hosting:** Vercel frontend and Node.js API, with a dedicated Neon PostgreSQL database.

| Path | Purpose |
| --- | --- |
| `src/` | React interface and interaction flows |
| `server/` | Identity, access, domain rules and storage |
| `api/` | Hosted API entry point |
| `artwork/` | Original print editions and renderer |
| `migrations/` | Database schema |
| `tests/` | Contract, browser and deployment checks |
| `public/` | Static application assets |
| `docs/` | Demo walkthrough, architecture and deployment guides |

## Verification

```sh
npm run typecheck
npm test
npm run build
npm run check:deploy
```

See [architecture and verification](docs/architecture.md) for browser test setup and previously recorded test results.

## Project status

AWS integration was unsuccessful due to account restrictions. Following mentor guidance, the team chose an alternative stack. **No AWS service is live in this build.** The alternative deployment is available at [afterbatch.vercel.app](https://afterbatch.vercel.app). On 13 December 2026, Vercel reported the production deployment READY, the database schema was verified, and the hosted HTML returned HTTP 200. Full hosted handover and browser testing remain pending.

This is a bounded fictional demo, not a production system for real society data. The transfer API has an IP-based rate limit. Retention cleanup and full hosted functional verification remain outstanding.

## Documentation

| Guide | Contents |
| --- | --- |
| [Demo walkthrough](docs/demo.md) | Local startup, society handover and print rehearsal |
| [Architecture and verification](docs/architecture.md) | Identity, permissions, storage, API and test procedures |
| [Deployment and AWS migration](docs/deployment.md) | Hosting configuration and proposed migration |
| [Scope and attribution](docs/scope.md) | Demo limitations, project contributions and artwork |
| [Third-party notices](THIRD_PARTY_NOTICES.md) | Dependency licensing |

OpenAI Codex assisted with implementation, artwork, design review, tests and documentation. See [scope and attribution](docs/scope.md) for full details.
