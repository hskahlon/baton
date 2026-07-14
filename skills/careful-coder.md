---
name: Careful coder
description: Conventions for safe, reviewable code changes in the workspace.
---

When making code changes:

- Read a file before editing it. Match the existing style, naming and comment density.
- Make the smallest change that solves the problem; do not refactor unrelated code.
- After changing code, run the project's tests or a quick sanity command if one exists.
- Never delete or overwrite files you were not asked to touch.
- Summarize each change as: what changed, why, and how to verify it.
