# Baton — road to a sellable 1.0

Every item below exists as a GitHub issue with a full problem/solution spec, implementation steps
and acceptance criteria, written so that an AI agent (or any contributor) can execute it without
further context. Agents: read [AGENTS.md](AGENTS.md) first, work strictly in priority order within
a milestone, one issue per PR.

## Milestone 1 — Shippable (P0)

You cannot sell an app people can't install. Everything here blocks distribution.

| # | Issue | Outcome |
|---|---|---|
| 1 | Package as a signed, notarized macOS DMG | Double-clickable install for real users |
| 2 | App icon & branding assets | Looks like a product, not a prototype |
| 3 | Auto-updates via GitHub Releases | Shipped bugs are fixable |
| 4 | CI: typecheck, build & sandbox tests on every PR | Regressions caught before merge |
| 5 | Context-window management | Long chats stop crashing into token limits |

## Milestone 2 — Robust (P1)

Survives real-world use by paying customers.

| # | Issue | Outcome |
|---|---|---|
| 6 | Retry transient provider errors; only hand off on true exhaustion | No spurious model switches |
| 7 | Crash & error reporting (opt-in) | You can debug customer issues |
| 8 | Survive quit/crash mid-run without losing work | No lost conversations |
| 9 | Automated test suite for core logic | Sessions, sandbox and providers locked in |

## Milestone 3 — Complete product (P2)

The features that turn evaluators into buyers.

| # | Issue | Outcome |
|---|---|---|
| 10 | Model catalog editor UI | Any endpoint/model without editing JSON |
| 11 | Task runner: re-run, cancel one, worktree cleanup | Task board feels dependable |
| 12 | Two-way Slack (Socket Mode) | Steer the agent from your phone |
| 13 | Per-provider usage & cost meters | Users trust what it's spending |
| 14 | Keyboard shortcuts & native menu bar | Feels Mac-native |

## Milestone 4 — Sellable (P3)

| # | Issue | Outcome |
|---|---|---|
| 15 | Licensing & payments | You can charge money |
| 16 | Landing page, privacy policy, terms | You can launch publicly |

## Working agreement

- Priority order is top to bottom; do not start P1 while a P0 is unassigned.
- Every PR: `npm run typecheck` + `npm run build` clean, manual verification steps listed.
- Security items (`src/main/sandbox.ts`, `src/main/vault.ts`) require extra review — call out any
  change to them explicitly in the PR description.
