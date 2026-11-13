# KindredKeeper PWA and Ship (WP9 + WP10) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** KindredKeeper installs as a PWA, works offline after first load, runs on a Raspberry Pi behind HTTPS, and is ready to push to `github.com/vayalildanie/kindredkeeper`.

**Architecture:** Next's `app/manifest.ts` plus a service worker (Serwist, or a hand-written `public/sw.js` if Serwist's Next 16 integration fails) that precaches the app shell and static assets, serves navigations network-first with a cached fallback, and announces updates. A multi-stage Docker image (standalone Next output) runs on `linux/arm64`; Caddy terminates HTTPS in front of it.

**Tech Stack:** Next.js 16.4.6, Serwist, Playwright, sharp (icon generation, dev only), Docker + buildx, Caddy 2, GitHub Actions.

**Spec:** `docs/ROADMAP.md` (Decisions: PWA, Hosting); `docs/superpowers/specs/2026-11-05-kindredkeeper-document-design.md` §9–10. Requires the data plan complete (offline test needs saved characters).

## Global Constraints

- Read `node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md` and the `output: "standalone"` docs before Tasks 2–4.
- Manifest: `name` "KindredKeeper", `short_name` "KindredKeeper", `description` "Vampire: The Masquerade 5th Edition character sheet — offline, installable.", `start_url` "/", `scope` "/", `display` "standalone", `background_color` and `theme_color` `#0b0c10`, icons 192, 512 and maskable 512 (PNG).
- Icons are original: a blood drop drawn from Lucide's `droplet` path (ISC licence) in `#c81e3a` on `#0b0c10`; nothing from `sanguinesheet.app`.
- Service worker registers in production builds only; `/lab` is never precached.
- Service workers need HTTPS except on localhost; the Pi is served only over HTTPS.
- Pushing, adding a remote, or creating the GitHub repo is done by the user or after their explicit go-ahead in chat (Task 7 stops for it).
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Offline reload after first visit → app opens with the last saved character, not the browser's offline page (Task 3).
2. A new deploy while the app is open → "Update available — Reload" toast; reload switches version; edits made before reload are kept (Task 3).
3. Pi restarts → container comes back (`restart: unless-stopped`), HTTPS certificate persists in a volume (Task 5).
4. iPhone home-screen install → correct icon (apple-touch-icon 180), standalone, safe area respected (Task 1, manual device check in Task 6).
5. Visual baselines differ between Windows and Linux → CI compares against Linux baselines only, no skips left (Task 4).

---

### Task 1: Icons and manifest

**Files:** Create `scripts/make-icons.mjs` (sharp, dev dependency), `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon-180.png`, `src/app/manifest.ts`, `tests/e2e/pwa.spec.ts`; Modify `src/app/layout.tsx` (icons/apple metadata); replace `src/app/favicon.ico`.

- [ ] Failing e2e: `GET /manifest.webmanifest` returns JSON with the exact Global Constraints fields; each icon URL returns 200 `image/png` with matching dimensions; `<link rel="apple-touch-icon">` present. Implement (`npm run icons` script), GREEN, provenance test still passes. Commit `feat: original icons and web app manifest`.

### Task 2: Service worker

**Files:** Serwist setup per its Next 16 example (or `public/sw.js` + `src/components/shell/register-sw.tsx`), `tests/e2e/offline.spec.ts`.

**Interfaces:** `registerServiceWorker(onUpdate: (apply: () => void) => void): void` called from the shell in production; precache list = build manifest minus `/lab`; navigations network-first, fallback cached `/`; static assets cache-first; cache name includes the build id.

- [ ] Failing e2e (production server): first visit, `await page.evaluate(() => navigator.serviceWorker.ready)`, edit Strength to 4, `context.setOffline(true)`, reload → "Strength 4 of 5" visible (Review Focus 1). Implement, GREEN on `desktop` and `phone` (skip `phone-webkit` if WebKit offline SW is unsupported, with a comment). Commit `feat: offline service worker`.

### Task 3: Update flow

**Files:** Modify the SW registration and shell; test in `offline.spec.ts`.

- [ ] Failing test: simulate a waiting worker (`page.evaluate` posting a fake update via the registration hook exposed under `window.__kkTestUpdate` in test builds only) → toast "Update available" with a "Reload" button (`role="status"` region); clicking reloads; character data unchanged (Review Focus 2). Implement, GREEN. Commit `feat: update-available prompt`.

### Task 4: CI hardening and Linux baselines

**Files:** `.github/workflows/ci.yml`, `.github/workflows/update-snapshots.yml`, `playwright.config.ts`.

- [ ] Add `update-snapshots.yml` (`workflow_dispatch`, ubuntu, runs `npx playwright test tests/e2e/visual.spec.ts --update-snapshots --project=desktop --project=phone`, uploads `tests/e2e/**/*-linux.png` as an artifact). Pin every action to a full commit SHA with the tag in a comment. Remove `ignoreSnapshots: !!process.env.CI` only after Linux baselines are committed (done after first push, Task 7). Add an `npm audit --omit=dev --audit-level=high` step. Verify YAML parses (`npx js-yaml`). Commit `ci: pinned actions, audit, snapshot workflow`.

### Task 5: Raspberry Pi image and HTTPS

**Files:** Create `Dockerfile` (multi-stage: `node:24-bookworm-slim` deps → build → runner using `.next/standalone`, non-root user, `HOSTNAME=0.0.0.0`, `PORT=3000`), `.dockerignore`, `deploy/compose.yaml` (services `app` and `caddy`, `restart: unless-stopped`, volumes `caddy_data`, `caddy_config`), `deploy/Caddyfile` (`{$KK_DOMAIN}` → `reverse_proxy app:3000`; a commented `tls internal` block for LAN-only use), `docs/DEPLOY-PI.md`.

- [ ] Verify locally: `docker buildx build --platform linux/arm64 -t kindredkeeper:test .` succeeds (needs the Docker daemon running — if not, stop and report so the user can start Docker Desktop); `docker run --rm -p 3000:3000 kindredkeeper:test` (native arch build) serves `/` and `/manifest.webmanifest`; `/lab` returns 404.
- [ ] `docs/DEPLOY-PI.md`: Pi OS 64-bit requirement, Docker install, copy `deploy/`, set `KK_DOMAIN`, `docker compose up -d`, three HTTPS options with one-paragraph pros/cons table (public domain + Caddy auto-HTTPS; Tailscale with `tailscale cert`; Cloudflare Tunnel), update procedure (`docker compose pull && up -d`), backup reminder (characters live in each browser — use "Back up all"). Commit `feat: arm64 image, Caddy HTTPS and Pi runbook`.

### Task 6: Newcomer guide and final provenance

**Files:** Create `docs/GUIDE.md`; Modify `tests/unit/provenance.test.ts`, `README.md`.

- [ ] Guide per spec §10 (layers, where changes go, adding a field end to end, tests, glossary). Extend the provenance test to scan `docs/` too, allow-listing `src/config/site.ts`, `docs/ROADMAP.md` and the 2026-11-05 spec (attribution context). Add a manual device checklist to `docs/DEPLOY-PI.md` (install on iPhone and Android, offline reload, safe area). Commit `docs: newcomer guide and device checklist`.

### Task 7: Publish (stop for the user)

- [ ] Run `npm run check`, `npm run test:e2e`, `uv run pytest`, `npm audit --omit=dev`. Present the results and the exact commands to the user: create the GitHub repo `vayalildanie/kindredkeeper` (empty, no licence), `git remote add origin …`, `git push -u origin main`. **Do not run them without the user's explicit go-ahead.**
- [ ] After the push: trigger `update-snapshots.yml`, download the artifact, commit the Linux baselines, remove `ignoreSnapshots`, push (with go-ahead). Tick ROADMAP WP9–WP10.

---

**Done when:** the app installs and works offline on desktop and phone (e2e), the arm64 image builds, the runbook is followed once on the Pi by the user, and the repo is pushed with CI green.
