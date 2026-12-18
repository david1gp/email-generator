# Self-host email-generator.contentoren.de on contentoren-server, tailnet-only

## Goal

`https://email-generator.contentoren.de` is served by a Bun process on contentoren-server and is reachable
**only from our tailnet** (no Cloudflare Worker, no Cloudflare proxy/tunnel, not reachable from the public internet).
All consumers keep working and are verified end-to-end.

## Current state (facts)

- Code: `/adaptive/email-generator` (Hono + React Email, v0.21.0, remote `github.com:david1gp/email-generator`).
  Bun entry `src/server/server.ts`. Worker config `wrangler.leo.toml` (Worker `email-generator`, custom domains
  `email-generator.contentoren.de|.contentoren.com|.gruppenplan.de|.gruppenplan.com`, secret `MARKDOWN_RENDER_TOKEN`).
- No pandoc use in email-generator. Pandoc (`/adaptive/pandoc`) already runs on contentoren-server, out of scope.
- Hosts (tailnet): contentoren-server `100.119.226.10` (`contentoren-server.tailfc987f.ts.net`), wonder1-server `100.122.200.114`.
- Infra repo: `/servers/contentoren-server` (operational; compare with `/home/david/leo/contentoren-server` before editing).
  prodctl routes = Cloudflare Tunnel only (no private route type). Root Caddy on contentoren-server owns `:443`
  (`/servers/contentoren-server/caddy/config/Caddyfile`); tailnet-only pattern with remote-IP allowlist documented in
  `/servers/contentoren-server/docs/20261125_voice_provider_compare.md`. Podman Quadlets already reach `100.119.226.10`
  (e.g. `AddHost=email.contentoren.de:100.119.226.10` in `/servers/contentoren-server/zitadel/podman/zitadel.container`).

### Consumers

| consumer                                                                                                                     | runtime                                                                               | config                                                  | target                          |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------- |
| billing (also eventoren + semesterkur booking/invoice/offer emails)                                                          | Bun on our servers (prod + wonder1 preview)                                           | `EMAIL_GENERATOR_BASE_URL`                              | `.contentoren.de` (tailnet)     |
| allgroups-chat, capitalflowacademy-v2, coachingcompany, filmschauspielschule (+ eventoren/semesterkur auth emails if direct) | self-hosted Convex actions (Podman on contentoren-server; previews on wonder1-server) | `BASE_URL_EMAIL_GENERATOR`                              | `.contentoren.de` (tailnet)     |
| nikolacalio                                                                                                                  | Cloudflare Pages Functions (cannot join tailnet)                                      | `BASE_URL_EMAIL_GENERATOR` (`.env*`, `wrangler*.jsonc`) | **`.contentoren.com` (Worker)** |
| allgroups-chat preview/dev                                                                                                   | `email-generator.leg.tj` (separate public deployment)                                 |                                                         | unchanged                       |

## Decisions

1. Run email-generator's own Hono app with `Bun.serve` (no bun-pages); prodctl bare app on contentoren-server, bound to `127.0.0.1:<prodctl port>`, **no prodctl/tunnel route**.
2. Tailnet-only ingress: root Caddy site `email-generator.contentoren.de` → `reverse_proxy 127.0.0.1:<port>`, requests allowed only from tailnet (`100.64.0.0/10`), loopback and the local Podman source ranges actually observed; everything else 403. TLS via DNS-01 (same mechanism the existing Caddy/certs use).
3. DNS: `email-generator.contentoren.de` = DNS-only (unproxied) A record → `100.119.226.10` (CGNAT, unroutable from the internet). Worker custom domain for `.contentoren.de` removed.
4. Worker stays for `.contentoren.com`, `.gruppenplan.de`, `.gruppenplan.com`; deployed from the same source.
5. nikolacalio switches to `https://email-generator.contentoren.com` (deployed before the DNS cutover).
6. Cutover immediately, no soak/rollback period.
7. Deploy the origin with `bun run deploy:origin` (`prodctl deploy email-generator`), or deploy Workers and origin together with `bun run deploy`; no CI.
8. Concurrency: one Bun process. Rendering is synchronous JS (ms per email); I/O is concurrent. Add `reusePort` processes only if measured p95 is a problem.
9. Pandoc hardening P1–P4 deferred (pandoc: no auth on `/convert/*`, no concurrency cap, size checked after buffering, live 0.7.0 vs repo 0.7.1).

## Tasks

1. ✅ Runtime config (PORT/PRODCTL_PORT_DEFAULT/HOST, VERSION, SIGTERM, in-memory cache for `/` and `/openapi`). Branch `feat/bun-origin` (worktree `/tmp/david/eg-9cfw`), commits `f0d5749`, `0547210`.
2. ✅ Ops files: `ops/prod/prodctl.json`, `ops/prod/systemd/email-generator.service` (env `%h/.config/email-generator/env`, `MARKDOWN_RENDER_TOKEN`), script `deploy:origin`. Leave `VERSION` unset in the origin environment so the runtime uses the deployed package version.
3. ✅ Deployed: prodctl app `email-generator`, user `email-generator`, `127.0.0.1:8343`, env `/home/email-generator/.config/email-generator/env` (0600), no routes; main `b3b6495`. Load: 50 concurrent renders p50 ~300 ms / p95 ~500–750 ms (single process, sufficient).
   Original task: merge `feat/bun-origin` to main, push; `prodctl create` the bare app **without public route**, write env file (secret copied from the Worker's value source `.env`/`.env.leo`), `bun run deploy:origin`; verify on contentoren-server `curl 127.0.0.1:<port>/health`.
4. ✅ nikolacalio `53cff52` pushed, Pages deploy `195c0150`, Pages prod env `.com`. Original task: nikolacalio → `.contentoren.com`: env files + `wrangler*.jsonc` + code default; deploy to Pages; smoke one render path.
5. ✅ Infra `3123626` (`/servers/contentoren-server/caddy`): certbot CF DNS-01 cert + deploy hook, allow `100.64.0.0/10 127.0.0.0/8 ::1` (Podman containers appear as `100.119.226.10`), public IP → 403. Original task: Caddy tailnet-only site on contentoren-server (commit in `/servers/contentoren-server`); verify with `curl --resolve email-generator.contentoren.de:443:100.119.226.10` from wonder1-server, and 403/no-answer via public IP.
6. ✅ Cut over: DNS-only A `100.119.226.10` TTL 60, Worker domain detached, commits `9449c91`, `d247765` (`wrangler.leo.toml` stays gitignored, `5e32aea`). Original task: remove Worker custom domain `.contentoren.de`; create DNS-only A record → `100.119.226.10`; verify `/health`, `/version` (no `x-worker-cache-version`), render from wonder1-server and from inside one Convex Podman container on contentoren-server.
7. ✅ Verified: billing prod+preview renders; 6 Convex prod containers + previews health/render 200; eventoren + semesterkur sign-in emails rendered by shared Authworks (`authworks.contentoren.de`, `AUTHWORKS_EMAIL_GENERATOR_BASE_URL`) and delivered (Stalwart). capitalflowacademy-v2 Convex `BASE_URL_EMAIL_GENERATOR` set to `.contentoren.de` (was unset). Original task: Consumers end-to-end: billing (eventoren + semesterkur confirmation emails), Convex auth emails (sign-in email) on eventoren/semesterkur and one more Convex project; browser subagent for UI flows.
8. ✅ (in `d247765`) Docs: update `docs/20260814_deploy_on_release.md` (release = `deploy:origin` + Worker deploy), README hosting section.

## Verification

- unit/integration: `bun run test` (use a free `PORT`; default 3055 may be occupied) in touched repo only
- origin: `prodctl status|logs email-generator`, curl `/health`, `/version`, one `POST /renderEmailTemplate/signUpV1`
- exposure: from tailnet → 200; via public IP / non-tailnet → refused or 403
- consumers: real flows via browser subagent on previews; container-level curl for prod Convex backends
