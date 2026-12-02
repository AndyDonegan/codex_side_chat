![KAPOW! codex_side_chat in a yellow comic-book burst](../../docs/images/kapow-banner.webp)

# Linux Desktop · VS Code

**✦ Preview install.** Local Linux Desktop testing is still open. Reports from different distributions are welcome.

## ✦ Install

1. Install the official **OpenAI Codex** extension (`openai.chatgpt`) in VS Code. Check that `python3 --version` reports Python 3.8 or newer and that `node --version` and `git --version` work.
2. Open a terminal in the downloaded repo and run:

   ```sh
   sh install/linux-desktop/install.sh
   ```

3. In VS Code, run **Developer: Reload Window** from the Command Palette. Open Codex and click **◧** to show Project History.

The script looks in `~/.vscode/extensions`. For a custom folder, append `--extensions-dir "/path/to/extensions"` to the install or restore command.

## ↶ Restore

Run this from the repo and reload the VS Code window.

```sh
sh install/linux-desktop/restore.sh
```

## ✦ Tell us how it went

Try opening a disposable chat from Project History, then restore. Report successes or snags with your Linux distribution and architecture, VS Code and Codex extension versions, and the step that worked or failed. Include any error text with personal paths and chat content removed. [Share your results on GitHub](https://github.com/AndyDonegan/codex_side_chat/issues)
