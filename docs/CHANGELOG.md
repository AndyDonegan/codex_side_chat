# Changelog

Record the current change set under **Unreleased**. At the next substantive commit, move the previous HEAD entry into dated history with its final Git date and hash.

## Unreleased

- Start the working spinner from Codex's turn-start event if the active status has yet to arrive. An isolated event fixture verified the spinner, waiting precedence and turn completion. Apply, automatic skip and byte-for-byte restore passed on an isolated copy of `26.1123.101703`.
- Add optional desktop automatic reapply with Windows Task Scheduler, a macOS LaunchAgent and a Linux Desktop systemd user watcher. The guides cover setup, logs and removal.
- Explicitly mark the three desktop install, restore and automatic reapply guides as untested on their target platforms and invite feedback on GitHub.
- Verify on isolated Codex copies that the scheduled command applies a new build, skips a manually restored build and picks up the next version. Check generated systemd units with `systemd-analyze verify`, parse the Windows task XML and macOS plist, and exercise scheduler commands with mocked backends. Live desktop scheduler and Codex update checks remain open.
- Give each platform install guide its own comic-book banner with platform artwork and descriptive alt text. Verify all four WebP assets and local documentation links.

## 2026-12-02 · `7039d68`

- Add platform install and restore guides and launchers for Windows, macOS, Linux Desktop and Linux Server. The shared patcher accepts a custom extensions folder and checks the selected Codex bundle before replacing it. Use Codex's bundled `macos-*` executable directory on macOS.
- On an isolated copy of Linux x64 Codex `26.1123.92249`, verify apply, reapply, byte-for-byte restore and automatic skip, including the existing Linux Server command. Check desktop target selection and custom paths with renamed Linux bundle copies. Check the bundled executable lookup with simulated platforms. Native Windows, macOS and Linux Desktop checks remain open.

## 2026-12-02 · `be528f4`

- Add chats started in the native Codex window after their first message. Read the new thread on the live connection and briefly retry if Codex is still saving it. A fictional host fixture verified grouping, delayed reads, deduplication and title updates. Isolated patch upgrade and restore passed on all three documented Codex builds.
- Refresh the public README with the KAPOW banner, linked screenshots and a quick guide to the controls.
- On 2 December 2026, the project owner signed off the live VS Code checks for project colour menus and reload persistence (`HISTORY-001`), working and waiting status and archive and delete actions (`HISTORY-002`), and first-message discovery, title updates and refresh persistence for native chats, including chat creation via **+** (`HISTORY-003`).

## 2026-12-02 · `94837d5`

- Rename the project, checkout, GitHub repository, App Server client and systemd watcher to `codex_side_chat`. The old GitHub URL redirects to the renamed repository and its existing history.
- Add per-project title colour overrides alongside the existing folder colour overrides. Both options reuse the existing colour picker and reset to their own defaults.
- Add chat and project archive and delete controls, keep selected-chat deletion in the project context menu, and guard actions against active chats in the webview and host.
- Show working and waiting states using live Codex thread status and pending question information. Save a generated or prompt-based title for chats started from the project panel.
- Make patch compatibility checks tolerate renamed generated helpers and stop on missing or ambiguous hooks. Update the public feature and compatibility notes.
- Adopt the shared agent workflow and add the documentation index, ownership tracker, project reference, branch snapshot and open work queue.
- Use an ignored `generated-temp/` folder with descriptive subfolders for disposable visuals and drafts.
- Headless Chrome verified independent colour changes and resets, working and waiting indicators, and action guards with fictional chats. JavaScript syntax and local documentation links passed. Isolated apply, reapply, byte-for-byte restore and automatic skip passed on Codex `26.1120.50957`, `26.1123.91003` and `26.1123.92249`.

## 2026-11-30 · `aeb8acb`

- Publish the Linux x64 VS Code Server patch with project grouping, chat opening and creation, confirmed deletion, sorting, a seven-day filter, colour previews and a usage footer.
- Include installation, restore and optional systemd reapplication instructions with sample screenshots. The original publication verified the patch against Codex `26.1120.50957` and checked the systemd units and README paths.
