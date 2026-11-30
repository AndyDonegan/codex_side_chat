# Codex Project Chat History

Browse your saved Codex conversations by project from a resizable history panel inside the official Codex pane in VS Code. Select a chat to reopen it where you already work, or use the **+** next to a project to start a chat in that folder.

This is an unofficial patch for the Codex extension on **Linux x64 VS Code Server**. It reads locally indexed, unarchived chats through the Codex App Server. The conversations stay in Codex.

![Inline history panel with project groups, chat ages, sorting controls and an account usage footer](docs/images/project-history.png)

*The screenshots show the project's panel rendered with fictional chats and sample usage figures.*

## What it adds

- **Project history.** Expand or collapse projects, reopen a chat, or start a new one in its folder. Git subfolders and linked worktrees are grouped with their main checkout when Git can resolve it.
- **Sorting and filters.** Sort projects by last activity, alphabetically, or in a custom drag order. Chat ages reflect the last conversation turn. The activity dot fades over seven days, and you can hide chats older than seven days.
- **Colours.** Set defaults for project folders, project names and chats. Right-click an individual project or chat to set its colour. The picker previews changes as you make them.
- **Chat actions.** Select chats or use the right-click menu to delete them from Codex after confirmation.
- **Usage footer.** See the remaining allowance and reset time for each window reported by Codex. The footer refreshes once a minute while the Codex pane is visible.

![Chat colour picker showing the selected hex value and the seven-day activity fade preview](docs/images/colour-settings.png)

## Install

Run these commands on the **Linux x64 host where VS Code Server runs**. For a remote workspace, use its integrated terminal.

1. Install the official **OpenAI Codex** extension (`openai.chatgpt`) on that host. Check that `python3`, `node` and `git` are available.
2. Clone the project and apply the patch.

   ```sh
   mkdir -p ~/projects
   git clone https://github.com/AndyDonegan/code_chat_history.git ~/projects/code_chat_history
   cd ~/projects/code_chat_history
   python3 inline-patch/patch.py
   ```

3. Run **Developer: Reload Window** from the VS Code Command Palette. Open Codex. Use the **◧** button to show or hide the history panel.

The patch selects the highest installed Linux x64 Codex version that VS Code hasn't marked obsolete under `~/.vscode-server/extensions`. It saves a copy of that version's original JavaScript bundle. The setup was verified with Codex extension version `26.1120.50957`. If an update changes the code the patch hooks into, the script stops at the compatibility check.

## Reapply the patch automatically

The optional user-level systemd watcher checks when your user services start and whenever VS Code writes its extension registry. It attempts to patch a new Codex installation and skips one that already has a patch backup. If Codex has already loaded the new build, reload the VS Code window after the watcher runs.

From the project root, run:

```sh
mkdir -p ~/.config/systemd/user
install -m 0644 inline-patch/systemd/code-chat-history-patch.path \
  inline-patch/systemd/code-chat-history-patch.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now code-chat-history-patch.path code-chat-history-patch.service
```

The supplied service expects the checkout at `~/projects/code_chat_history`. If you cloned it elsewhere, edit `ExecStart` in the service file before installing it. The service looks for Node.js in the default `fnm` location and standard system paths. If needed, add your Node.js directory to its `PATH`.

To see when the watcher last ran or why a patch failed, use:

```sh
journalctl --user -u code-chat-history-patch.service
```

## Restore the original Codex bundle

From the project root, restore the original bundle for the selected installation and reload VS Code.

```sh
python3 inline-patch/patch.py --restore
```

The watcher respects a manual restore for that version. To turn off automatic patching for future versions, disable the watcher and its startup check:

```sh
systemctl --user disable --now code-chat-history-patch.path code-chat-history-patch.service
```
