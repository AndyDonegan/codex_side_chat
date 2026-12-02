# Changelog

Record the current change set under **Unreleased**. At the next substantive commit, move the previous HEAD entry into dated history with its final Git date and hash.

## Unreleased

- Rename the project, checkout, GitHub repository, App Server client and systemd watcher to `codex_side_chat`. The old GitHub URL redirects to the renamed repository and its existing history.
- Add per-project title colour overrides alongside the existing folder colour overrides. Both options reuse the existing colour picker and reset to their own defaults.
- Add chat and project archive and delete controls, keep selected-chat deletion in the project context menu, and guard actions against active chats in the webview and host.
- Show working and waiting states using live Codex thread status and pending question information. Save a generated or prompt-based title for chats started from the project panel.
- Make patch compatibility checks tolerate renamed generated helpers and stop on missing or ambiguous hooks. Update the public feature and compatibility notes.
- Adopt the shared agent workflow and add the documentation index, ownership tracker, project reference, branch snapshot and open work queue.
- Use an ignored `generated-temp/` folder with descriptive subfolders for disposable visuals and drafts.
- Headless Chrome verified independent colour changes and resets, working and waiting indicators, and action guards with fictional chats. JavaScript syntax and local documentation links passed. Isolated apply, reapply, byte-for-byte restore and automatic skip passed on Codex `26.1120.50957`, `26.1123.91003` and `26.1123.92249`. The [work queue](reviews/project-todo.md) tracks live checks.

## 2026-11-30 · `aeb8acb`

- Publish the Linux x64 VS Code Server patch with project grouping, chat opening and creation, confirmed deletion, sorting, a seven-day filter, colour previews and a usage footer.
- Include installation, restore and optional systemd reapplication instructions with sample screenshots. The original publication verified the patch against Codex `26.1120.50957` and checked the systemd units and README paths.
