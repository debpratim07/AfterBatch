# Deployment and AWS migration

AWS integration was unsuccessful due to account restrictions. Following mentor guidance, the team chose an alternative stack. No AWS service is live in this build. The alternative stack has been deployed; the AWS migration remains a proposal.

## Current deployment

- **Public demo:** [afterbatch.vercel.app](https://afterbatch.vercel.app)
- **Hosting:** Vercel production deployment, reported READY on 13 December 2026.
- **Database:** dedicated Neon PostgreSQL project; migration applied and `demos`, `files`, and `editions` tables verified.
- **Configuration:** server-only pooled database URL using a separate runtime role; no credentials committed.
- **Traffic control:** an active Vercel firewall rule limits `/api/transfer` to 100 requests per IP per 60 seconds.
- **Verification:** hosted HTML returned HTTP 200. The deployment logs included TypeScript type-definition diagnostics despite the completed build. Full hosted API, browser, persistence and cross-demo access tests remain pending.
- **Git integration:** initial deployment was created from a pinned `main` commit. Automatic redeploys on GitHub pushes are not configured; the Vercel GitHub integration must be connected separately.

**Deployed architecture**

```mermaid
flowchart LR
  B[Browser] --> V[Vercel static assets]
  B -->|POST /api/transfer| F[Vercel Node function]
  F -->|Pooled TLS| N[(Dedicated Neon PostgreSQL)]
  F --> A[Bundled original artwork]
```

## Reproduction runbook

For a new environment, follow these steps. Do not recreate the existing production resources.

1. After authorization, create a **new dedicated** Neon PostgreSQL database. Review costs and limits first. Avoid sharing any existing project. Use a TLS connection and run [001.sql](../migrations/001.sql) once in its SQL editor. Alternatively supply the direct URL privately as `DATABASE_URL` to a trusted migration shell and run `npm run migrate`. The migration is idempotent. Verify tables `demos`, `files` and `editions`.
2. Use a separate runtime database login with schema usage and the minimum table permissions required by the application. The current dedicated runtime role has read/write access scoped to the `afterbatch` database's public schema; narrower table grants are recommended before broader use. Keep migration credentials separate. Configure the pooled TLS connection string as a server-only secret.
3. After publication approval, import the clean repository into a new Vercel project at repository root. Use the Vite preset, a supported Node version satisfying the package engine, `npm ci` including development dependencies, `npm run build` and output directory `dist`. [vercel.json](../vercel.json) includes both PNGs with the Node function [api/transfer.ts](../api/transfer.ts). The static output by itself cannot serve the API.
4. Configure `APP_ENV` for production, `FILE_STORE` for postgres and `IDENTITY_PROVIDER` for demo, all lowercase. Set `DATABASE_URL` to the new runtime connection. See [.env.example](../.env.example) for local defaults. Keep all database settings server-side. The hosted entry rejects missing settings and cannot fall back to embedded storage.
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
2. Copy blobs to private S3 using demo and file IDs. Keep public access blocked, encrypt objects, restrict read/write permissions to the application prefix and verify SHA-256 before switching. [The optional storage adapter](../server/s3.ts) needs a real authenticated client and composition setting. It was tested with an in-memory double only. Plan for orphan cleanup after failed transactions and retain the previous store until verified.
3. Replace fictional sessions with verified Cognito identities mapped to club memberships server-side. Check issuer, audience and expiry. Re-test role revocation and cross-club denial with synthetic users before switching. Keep demo identity isolated from real data.
4. Route the existing API through API Gateway and a Lambda event translator. Test binary responses, payload limits, latency, database pooling and redacted errors. Monitor failures and budgets. Keep the previous API route available for rollback. No proposed service has been verified on AWS.
