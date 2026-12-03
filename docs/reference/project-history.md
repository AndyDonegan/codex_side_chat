# Project history reference

## Panel and project grouping

The history panel lives inside the Codex sidebar. Use **◧** to toggle it, drag the divider to resize it and use **↻** to refresh. Left-click a project title to expand or collapse its chats. Select a chat to reopen it in Codex. Use **+** beside a project to start a chat with its first message in that project's root. The panel attempts to save a generated title, using a shortened first message if title generation fails.

The panel lists locally indexed, unarchived Codex chats. When a chat started in the Codex window receives its first message, the host reads that thread on the live connection and adds it to the appropriate project. It briefly retries if the thread is still being saved. Git subdirectories and linked worktrees are grouped by the main checkout when Git resolves it. For other absolute paths, grouping falls back to the containing workspace folder or the chat directory. Chat activity comes from the latest turn. The filter and sort controls offer a seven-day age filter and activity, alphabetical or custom project order.

## Colours

The settings menu controls the global folder icon, project name and chat colours. Right-click a project title and choose **Folder colour** or **Project title colour**, or right-click a chat to open its colour picker. The picker previews changes on the corresponding row. Each reset uses the associated global default. Project title colour uses the VS Code theme colour when no global title colour is set. Overrides live in webview storage and are keyed by project path or chat ID.

## Status and chat actions

An idle chat has a selection checkbox. A working chat shows a spinner as soon as the panel receives a turn-start event or an active thread status. A chat awaiting structured input or approval shows **?**. The host reads loaded thread status from the live Codex connection and supplements waiting status with question events and pending-question information read from local session logs.

Chat rows provide archive and delete controls. Project controls apply to all listed chats in the group, including those hidden by the age filter. Project-wide archives and permanent deletions require confirmation. A single-chat archive applies immediately. To delete selected idle chats, select them and use the selected-chats action in a project's right-click menu. Active chats disable their actions and group-wide actions that would include them. Before executing a request the host checks again for active chats among the targets.

## Source entry points

- [`history.js`](../../history.js) starts a local App Server to list chats and read recent turn timestamps. It also groups the chat directories and reads pending question IDs from local session logs.
- [`inline-patch/host.cjs`](../../inline-patch/host.cjs) bridges VS Code and the webview. It publishes project snapshots, watches usage and thread status, and sends chat actions to the live connection.
- [`inline-patch/history-panel.js`](../../inline-patch/history-panel.js) renders the panel, manages display settings and sends action routes. [`history-panel.css`](../../inline-patch/history-panel.css) owns the layout and appearance.
- [`inline-patch/patch.py`](../../inline-patch/patch.py) locates the newest non-obsolete Codex installation for the chosen target, checks its bundle and webview hooks, and installs or restores the patch. The [platform guides](../../README.md#install) own the operator commands.
- [`inline-patch/desktop-auto.py`](../../inline-patch/desktop-auto.py) configures the per-user desktop scheduler and captures the last run of the shared patcher's `--auto` mode.
