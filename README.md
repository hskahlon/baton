# ⌘ Baton

**The model-agnostic AI workbench for your Mac. Pass work between models like a relay team.**

Claude-style agentic power, without the terminal and without the lock-in. Baton is a native-feeling
Mac app where *any* model — Claude, GPT, Gemini, OpenRouter, or a local Ollama model — can chat with
you, work on your documents, and autonomously grind through a task queue inside a folder you choose
(and nowhere else).

> Why "Baton"? Because the killer feature is the handoff. When your Claude credits run out at 1am,
> Baton writes a continuation brief and passes the baton to the next model in your chain — mid-task,
> without losing state. Relay racing for AI.

---

## Features

- **Bring any model.** Anthropic, OpenAI, Google Gemini, OpenRouter, and local Ollama out of the box;
  any OpenAI-compatible endpoint with one config entry. Switch models per-chat, mid-conversation.
- **Keys run out? Keep running.** Configure a fallback chain. On a credit/auth failure Baton injects a
  handoff brief and continues the same conversation on the next model. You can also export a
  `handoff-*.md` brief manually and resume anywhere — even in a different tool.
- **A real sandbox, not a promise.** Attach one folder per chat. Every file tool is path-checked
  against the workspace root (symlink escapes included), and on macOS shell commands run under a
  `sandbox-exec` profile that *denies writes outside the folder at the OS level*.
- **Made for Mac humans, useful for coders.** Chat bubbles, toggles and folder pickers — no terminal
  required. Coders still get file editing, search, shell (with approval), git branches and PRs.
- **Documents are first-class.** Attach Word, PowerPoint, Excel, PDF or ODF files; Baton extracts and
  works on the content. Point it at a deck in your workspace and ask for a punch-up.
- **Skills you can see.** Skills are plain markdown files with macOS-style toggle switches. Flip them
  on/off per your mood; drop in your own.
- **Undo & branch conversations.** Every chat is a tree. Undo the last exchange, or branch from any
  message and explore an alternative — nothing is ever lost, and branches show up as switchable pills.
- **Autonomous task queue.** Queue tasks, hit Run. Baton works each one in an isolated git worktree,
  commits on a `baton/…` branch, opens a PR when a remote + `gh` CLI exist, and moves to the next.
- **Auto-review by a second model.** Pick a reviewer model; every task's diff gets reviewed and a
  verdict (approve / request changes) lands on the task card.
- **Slack in your pocket.** One incoming-webhook URL and Baton pings you on task completion, PRs,
  model handoffs, and pending approvals — so you can leave it working.

## Quick start

```bash
npm install
npm run dev        # launches the app
```

First run: paste an API key (stored encrypted via the macOS keychain — it never touches the renderer
or leaves your machine), optionally attach a folder, and go.

```bash
npm run build      # production build
npm run typecheck  # strict TS across main + renderer
```

## Security model

| Layer | Guarantee |
|---|---|
| API keys | Encrypted at rest with `safeStorage` (Keychain); main process only |
| File tools | Hard path-check against the workspace root; symlink escapes resolved and rejected |
| Shell tool | cwd locked to workspace; **macOS `sandbox-exec` denies writes outside it**; per-command user approval by default |
| Autonomous tasks | Run in an isolated git worktree, never your live checkout |
| Renderer | `contextIsolation` on, no node integration, strict CSP, all network calls in main |

## Architecture

```mermaid
flowchart LR
  UI[React renderer<br/>chat · tasks · skills] -- IPC --> Main
  subgraph Main [Electron main process]
    Agent[Agent loop] --> Providers[Provider layer<br/>Anthropic · OpenAI-compat]
    Agent --> Tools[Sandboxed tools<br/>files · shell · docs]
    Runner[Task runner<br/>worktree · PR · auto-review] --> Agent
    Sessions[(Session trees<br/>branch/undo)]
    Vault[(Encrypted key vault)]
    Slack[Slack webhook]
  end
  Providers --> APIs((Model APIs))
```

Sessions are stored as **trees**: each message points at its parent, and named heads point at leaves.
Branching is creating a head; undo is moving one. That's why nothing is ever destroyed.

## Roadmap

- Two-way Slack (reply to a task thread to steer the agent) via Socket Mode
- Packaged, signed `.dmg` (electron-builder)
- MCP server support for third-party tools
- Model catalog editor UI + usage/cost meters per provider
- Worktree cleanup & task re-run buttons

## License

MIT
