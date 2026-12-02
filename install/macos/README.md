![KAPOOEY! macOS with an enamel-style Apple silhouette](../../docs/images/macos-kapooey-banner.webp)

# macOS · VS Code Desktop

**✦ Preview install.** We haven’t yet tested these install, restore or automatic reapply steps in VS Code on macOS. We’d love feedback from Apple Silicon and Intel users.

## ✦ Install

1. Install the official **OpenAI Codex** extension (`openai.chatgpt`) in VS Code. In Terminal, check that `python3 --version` reports Python 3.8 or newer and that `node --version` and `git --version` work.
2. Open Terminal in the downloaded repo and run:

   ```sh
   sh install/macos/install.sh
   ```

3. In VS Code, run **Developer: Reload Window** from the Command Palette. Open Codex and click **◧** to show Project History.

The script looks in `~/.vscode/extensions`. For a custom folder, append `--extensions-dir "/path/to/extensions"` to the install or restore command.

## ↶ Restore

Run this from the repo and reload the VS Code window.

```sh
sh install/macos/restore.sh
```

## ✦ Optional automatic reapply

After manual install and restore work, open Terminal in the repo from your macOS desktop session and enable the preview LaunchAgent:

```sh
python3 inline-patch/desktop-auto.py enable
```

The LaunchAgent checks at setup, at sign-in and every five minutes while you’re signed in. Append the same `--extensions-dir` option if you used a custom folder. Keep the repo in place while enabled. A folder such as `~/projects` is a good place to keep it.

Check the last run with `cat ~/.codex_side_chat/desktop-auto.log`. The agent skips builds already patched or manually restored. If it patches an update while VS Code is open, reload the window.

To stop future checks, run `python3 inline-patch/desktop-auto.py disable`. Use the restore command above to remove the current patch.

## ✦ Tell us how it went

Try opening a disposable chat from Project History, then restore. Report successes or snags with your macOS version, chip type, VS Code and Codex extension versions, and the step that worked or failed. Include any error text with personal paths and chat content removed. [Share your results on GitHub](https://github.com/AndyDonegan/codex_side_chat/issues)

If you try automatic reapply, say whether a real Codex update was patched, a manually restored build stayed restored, and disabling stopped future checks. Include the relevant log output with personal paths removed.
