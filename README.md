# KindredKeeper

A character sheet for *Vampire: The Masquerade* 5th Edition: a Next.js progressive web app
that keeps characters in the browser and works offline. Dark "Nocturne" look with
per-clan accent colours; top section tabs on desktop, a bottom tab bar on phones.

Status: week-1 foundation. Core and Roll screens work with an in-memory character;
storage, import/export, the remaining screens and the PWA land in week 2 (see
[`docs/ROADMAP.md`](docs/ROADMAP.md)).

## Layout

| Path | What |
| --- | --- |
| `src/lib/sheet/` | The YAML character format: read, check, edit without damaging the text, import matching |
| `src/lib/rules/` | Dice, command line and vitals rules (pure, randomness injected) |
| `src/components/neon/` | The Neon Nocturne screens, command bar and receipts |
| `templates/character.yaml`, `docs/CHARACTER-FORMAT.md` | Character template and the guide for writing one |
| `schema/sheet-fixtures/` | Shared YAML test cases (read by TypeScript and Python) |
| `tests/unit/`, `tests/e2e/` | Vitest + Testing Library; Playwright (desktop, phone, phone-webkit) |
| `python/` | Python checker for the YAML fixtures (test tool only) |

## Commands

Requires Node 24+ (and Python 3.12+ for the checker).

| What | Command |
| --- | --- |
| Dev site | `npm run dev` → http://localhost:3000 |
| Unit + component tests | `npm test` (watch: `npx vitest`) |
| Browser tests, all viewports | `npm run test:e2e` (one project: `npx playwright test --project=phone`) |
| Lint + types + unit + build | `npm run check` |
| Python checker | `cd python && python -m venv .venv && .venv/Scripts/python -m pip install "ruamel.yaml>=0.18" pytest && .venv/Scripts/python -m pytest -q` |

`npm run test:e2e` builds and serves on port 3123; stop any stale server on that port first.

## License

MIT, see [`LICENSE`](LICENSE).
