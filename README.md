# codex_side_chat

![KAPOW! codex_side_chat in a yellow comic-book burst](docs/images/kapow-banner.webp)

**That Codex chat you need? It’s right where you left it.** Find your chats by project, jump back in with a click, and start new work in the right folder. It all happens in a resizable panel inside the Codex sidebar.

An unofficial add-on for the **OpenAI Codex extension on Linux x64 VS Code Server**. It reads locally indexed, unarchived chats through Codex. Your conversations stay in Codex.

[Install](#install) · [See the controls](#the-controls-at-a-glance) · [Automatic updates](#reapply-the-patch-automatically) · [Restore](#restore-the-original-codex-bundle)

[![Project history inside the Codex sidebar with grouped chats, sorting, chat ages and the usage footer](docs/images/project-history-sparkles.png)](docs/images/project-history.png)

*The screenshots show the panel with fictional chats and sample usage. Click either one for the original.*

## The controls at a glance

| What you can do | Where to find it |
| --- | --- |
| **Jump back into any project** | Click a project title to expand or collapse it, then click a chat to reopen it. Git subfolders and linked worktrees group under their main checkout when Git can resolve it. |
| **Start a chat in the right folder** | Click the project’s **+**. The panel saves a generated title or uses the opening message if title generation fails. Chats started in the Codex window join the list after their first message. |
| **Put recent work front and centre** | Use **≡** to sort projects by activity, name, or custom drag order. Hide chats older than seven days, or use **See all** to expand a long list. The activity dot fades with time since the last turn. |
| **See who’s waiting on you** | A spinner means the chat is working. **?** means it’s waiting for input or approval. |
| **Clear out finished work** | Archive or delete one chat or a whole project’s listed chats. Tick idle chats to delete a selection from the project’s right-click menu. Project archives and permanent deletes ask for confirmation. Active chats are protected. |
| **Make room when you need it** | Click **◧** to show or hide history, drag the divider to resize it, or click **↻** to refresh. |
| **Check your Codex allowance** | The footer shows the remaining allowance and reset time for each window Codex reports. It refreshes once a minute while the sidebar is visible. |

## ✦ Give your projects some colour

Set defaults for folder icons, project titles and chats under **⚙**. Right-click a project title to colour its icon or title independently, or right-click a chat to colour that row. Preview changes live, paste or copy a hex value, and reset any override to its default.

[![Chat colour picker with a hue slider, a hex field and the seven-day activity fade preview](docs/images/colour-settings-sparkles.png)](docs/images/colour-settings.png)

## Install

Run these commands on the **Linux x64 host where VS Code Server runs**. For a remote workspace, use its integrated terminal.

1. Install the official **OpenAI Codex** extension (`openai.chatgpt`) on that host. Check that `python3`, `node` and `git` are available.
2. Clone the project and apply the patch.

   ```sh
   mkdir -p ~/projects
   git clone https://github.com/AndyDonegan/codex_side_chat.git ~/projects/codex_side_chat
   cd ~/projects/codex_side_chat
   python3 inline-patch/patch.py
   ```

3. Run **Developer: Reload Window** from the VS Code Command Palette. Open Codex. Use the **◧** button to show or hide the history panel.

The patcher selects the highest installed Linux x64 Codex build that VS Code still considers current under `~/.vscode-server/extensions` and backs up its original bundle. It stops before writing if a required hook is missing or ambiguous.

**Verified builds** · `26.1120.50957` · `26.1123.91003` · `26.1123.92249`

Apply, reapply, restore and automatic skip passed on isolated copies of those builds. Live VS Code checks are recorded in the [changelog](docs/CHANGELOG.md#unreleased).

## Reapply the patch automatically

The optional user-level systemd watcher checks when your user services start and whenever VS Code writes its extension registry. It attempts to patch a new Codex installation and skips one that already has a patch backup. If Codex has already loaded the new build, reload the VS Code window after the watcher runs.

From the project root, run:

```sh
mkdir -p ~/.config/systemd/user
install -m 0644 inline-patch/systemd/codex_side_chat-patch.path \
  inline-patch/systemd/codex_side_chat-patch.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now codex_side_chat-patch.path codex_side_chat-patch.service
```

The supplied service expects the checkout at `~/projects/codex_side_chat`. If you cloned it elsewhere, edit `ExecStart` in the service file before installing it. The service looks for Node.js in the default `fnm` location and standard system paths. If needed, add your Node.js directory to its `PATH`.

If you installed the watcher before the project rename, run `systemctl --user disable --now code-chat-history-patch.path code-chat-history-patch.service` before enabling the renamed watcher.

To see when the watcher last ran or why a patch failed, use:

```sh
journalctl --user -u codex_side_chat-patch.service
```

## Restore the original Codex bundle

From the project root, restore the original bundle for the selected installation and reload VS Code.

```sh
python3 inline-patch/patch.py --restore
```

The watcher respects a manual restore for that version. To turn off automatic patching for future versions, disable the watcher and its startup check:

```sh
systemctl --user disable --now codex_side_chat-patch.path codex_side_chat-patch.service
```

If this puts a long-lost chat back at your fingertips, give the repo a **★**.

See the [documentation index](docs/README.md) for the project reference, changelog and work queue.
