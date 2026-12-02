# Deploy on release

## Goal

Deploy each release to the Bun origin for `email-generator.contentoren.de` and to the Workers serving `email-generator.contentoren.com`, `email-generator.gruppenplan.de`, and `email-generator.gruppenplan.com`.

## Decisions

- After GitHub release creation, run `bun run deploy:origin` for the tailnet-only Bun origin and `bun run deploy` for the configured Workers. `ops/release.sh` currently runs only the Worker command automatically, so run `bun run deploy:origin` manually for every release; do not add deployment to the npm publish workflow.
- Let deployment failure fail the release command visibly; deployment remains non-transactional across targets.
- Run Wrangler with a real Node runtime rather than Bun's `node` shim.
- Verify the deployed version through existing deployment output and version endpoints where available.

## Approach

The Worker deployment launcher uses real Node for Wrangler. After the release workflow completes, manually deploy the origin and verify `/version` on the origin and the Worker domains. The deployments are non-transactional; investigate and retry any failed target.

## Tasks

1. **Done** — Add `bun run deploy` to the local release workflow after GitHub release creation.
2. **Done** — Verify the release workflow change.
3. **Done** — Fix the Wrangler launcher to use real Node.
4. **Done** — Verify deployment subprocess behavior without uploading.
5. **Done** — Deploy the current release and verify target versions.

## Paths

- `ops/release.sh`
- `ops/deploy.ts`
- `docs/20260814_deploy_on_release.md`
