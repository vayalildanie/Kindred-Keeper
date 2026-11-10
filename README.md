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
| `src/lib/rules/` | Dice, ratings and vitals rules (pure, randomness injected) |
| `src/components/` | Sheet controls, dice tray, screens and the app shell |
| `src/app/lab/` | Component lab (`/lab`), served by `npm run dev` and test builds (`KK_LAB=1`) |
| `tests/unit/`, `tests/e2e/` | Vitest + Testing Library; Playwright (desktop, phone, phone-webkit) |
| `backend/` | Python Progeny interpreter and CLI |

## Commands

Requires Node 24+ (and [uv](https://docs.astral.sh/uv/) for the backend).

| What | Command |
| --- | --- |
| Dev site | `npm run dev` → http://localhost:3000 (component lab at `/lab`) |
| Unit + component tests | `npm test` (watch: `npx vitest`) |
| Browser tests, all viewports | `npm run test:e2e` (one project: `npx playwright test --project=phone`) |
| Lint + types + unit + build | `npm run check` |
| Backend tests | `cd backend && uv sync --locked && uv run pytest` |
| Validate / normalize a sheet | `uv run progeny validate file.json` / `uv run progeny normalize in.json -o out.json` |

`npm run test:e2e` builds and serves on port 3123; stop any stale server on that port first.

## License

MIT, see [`LICENSE`](LICENSE).
