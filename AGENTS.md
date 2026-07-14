# Agent onboarding — read this before touching code

You are working on **Baton**, an Electron + React + TypeScript app for macOS. This file gives you
everything you need to pick up a GitHub issue and land a correct PR without asking questions.

## Commands

```bash
npm install            # first time; if Electron fails to launch later: node node_modules/electron/install.js
npm run typecheck      # strict TS over main + renderer — MUST pass before any commit
npm run build          # production bundles via electron-vite — MUST pass before any commit
npm run dev            # launch the app for manual verification
```

There is no test runner wired up yet (see the testing issue). Until it exists, verify changes by
running the app.

## Architecture map

Two processes, talking only over IPC. **All secrets, network and file access live in `src/main`.**
The renderer never touches Node APIs.

| Path | What it is |
|---|---|
| `src/shared/types.ts` | Types shared by both processes, including the `BatonApi` IPC surface. Change IPC here FIRST. |
| `src/main/index.ts` | App entry, window creation |
| `src/main/ipc.ts` | Every `ipcMain.handle` registration — the main-process side of `BatonApi` |
| `src/preload/index.ts` | `contextBridge` exposure of `BatonApi` as `window.baton` — mirrors `ipc.ts` 1:1 |
| `src/main/settings.ts` | `settings.json` (non-secret prefs, model catalog) |
| `src/main/vault.ts` | API keys, encrypted with `safeStorage`. Never expose key material over IPC |
| `src/main/sandbox.ts` | **Security-critical.** Path guard + macOS `sandbox-exec` write guard for shell commands |
| `src/main/providers/` | Model adapters: `anthropic.ts` (native SDK) and `openaiCompat.ts` (everything else). Both implement `Provider` from `providers/types.ts` |
| `src/main/agent/loop.ts` | The agentic loop: model call → tool calls → results → repeat; handles mid-run model handoff |
| `src/main/agent/tools.ts` | Tool JSON schemas + executors (files, shell, docs, tasks) |
| `src/main/agent/chat.ts` | Orchestrates a chat run: session load, chain building, events, persistence |
| `src/main/sessions/store.ts` | Session **trees** (nodes + heads). Branch = new head; undo = move head. Never delete nodes |
| `src/main/tasks/` | Task queue store + autonomous runner (git worktrees, PR via `gh`, auto-review) |
| `src/main/skills/store.ts` | Markdown skills, injected into system prompt when enabled |
| `src/renderer/src/store.ts` | Zustand store; single `baton:event` channel drives all live UI updates |
| `src/renderer/src/components/` | React components, one per surface |

## Event flow for live updates

Main broadcasts `BatonEvent` (see `src/shared/types.ts`) on channel `baton:event`; the renderer
store's `handleEvent` switch consumes them. To add a live-updating feature: add an event variant to
the union, broadcast it from main via `broadcast()` (`src/main/events.ts`), handle it in
`store.ts`. Keep this pattern; do not add new channels.

## Hard rules

1. `npm run typecheck && npm run build` must pass before every commit. No `any` unless the SDK
   forces it.
2. Never weaken `src/main/sandbox.ts` or move file/shell/network access into the renderer.
3. Never log, broadcast, or return API keys. The renderer may only know *which* providers have keys.
4. IPC changes touch three files together: `src/shared/types.ts`, `src/main/ipc.ts`,
   `src/preload/index.ts`. Update all three or typecheck will not save you (preload is typed loosely).
5. Match existing code style: no semicolon-free rewrites, no new dependencies unless the issue
   says so, functional React components, CSS in `styles.css` using the existing variables.
6. UI copy is written for non-programmers first. Plain language, no jargon, no scolding.
7. Keep docs model-agnostic: name providers (Anthropic, OpenAI, Google…) when needed, never
   position one vendor's model as the default or headline.
8. One issue = one branch = one PR. Reference the issue number in the PR body. List manual
   verification steps you actually performed.

## Definition of done (every issue)

- [ ] Acceptance criteria in the issue all pass
- [ ] `npm run typecheck` and `npm run build` clean
- [ ] Manually exercised the changed flow in `npm run dev` (say what you did in the PR)
- [ ] No secrets in code, logs, or renderer
- [ ] README/ROADMAP updated if behavior or setup changed
