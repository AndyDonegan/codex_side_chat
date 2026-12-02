![KER-CHUNK! Linux Server with Tux perched on a blinking server rack](../../docs/images/linux-server-ker-chunk-banner.webp)

# Linux Server · VS Code Server

**✦ Verified on Linux x64.** Isolated apply, reapply, restore and automatic skip passed on Codex `26.1120.50957`, `26.1123.91003` and `26.1123.92249`. See the [changelog](../../docs/CHANGELOG.md#unreleased) for live VS Code checks.

## ✦ Install

1. On the server, install the official **OpenAI Codex** extension (`openai.chatgpt`). Check that `python3 --version` reports Python 3.8 or newer and that `node --version` and `git --version` work.
2. From the repo on the server, run:

   ```sh
   sh install/linux-server/install.sh
   ```

3. In VS Code, run **Developer: Reload Window** from the Command Palette. Open Codex and click **◧** to show Project History.

The script looks in `~/.vscode-server/extensions`. For a custom folder, append `--extensions-dir "/path/to/extensions"` to the install or restore command.

## ↶ Restore

Run this from the repo and reload the VS Code window. The watcher respects a manual restore for that build.

```sh
sh install/linux-server/restore.sh
```

## ✦ Optional automatic reapply

The user-level systemd watcher checks at startup and when VS Code updates its extension registry. Reload the VS Code window if the extension was already running when the patch reapplied.

The supplied units use `~/projects/codex_side_chat` and the default VS Code Server extensions folder. For a different checkout, update the script path in `ExecStart`. For a custom extensions folder, add `--extensions-dir` to `ExecStart` and point `PathChanged` to that folder’s `extensions.json`. Add your Node.js directory to the service’s `PATH` if you use a location outside the default `fnm` and system paths.

If you installed the watcher before the repo rename, first run `systemctl --user disable --now code-chat-history-patch.path code-chat-history-patch.service`.

From the repo, enable the watcher:

```sh
mkdir -p ~/.config/systemd/user
install -m 0644 inline-patch/systemd/codex_side_chat-patch.path \
  inline-patch/systemd/codex_side_chat-patch.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now codex_side_chat-patch.path codex_side_chat-patch.service
```

Check the log with `journalctl --user -u codex_side_chat-patch.service`. To stop future automatic reapplies:

```sh
systemctl --user disable --now codex_side_chat-patch.path codex_side_chat-patch.service
```
