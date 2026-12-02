![KABLAM! Windows with four blue comic-book window panes](../../docs/images/windows-kablam-banner.webp)

# Windows · VS Code Desktop

**✦ Preview install.** We haven’t yet tested these install, restore or automatic reapply steps in VS Code on Windows. If you give them a try, we’d love to hear how it went.

## ✦ Install

1. Install the official **OpenAI Codex** extension (`openai.chatgpt`) in VS Code. In PowerShell, check that `python --version` reports Python 3.8 or newer and that `node --version` and `git --version` work.
2. Quit VS Code. Open PowerShell in the downloaded repo and run:

   ```powershell
   .\install\windows\install.cmd
   ```

3. Reopen VS Code, open Codex and click **◧** to show Project History.

The script looks in `%USERPROFILE%\.vscode\extensions`. For a custom folder, append `--extensions-dir "D:\VS Code Extensions"` to the install or restore command and substitute your folder.

## ↶ Restore

Quit VS Code, run this from the repo, then reopen VS Code.

```powershell
.\install\windows\restore.cmd
```

## ✦ Optional automatic reapply

After manual install and restore work, open PowerShell in the repo and enable the preview Scheduled Task:

```powershell
python .\inline-patch\desktop-auto.py enable
```

The task runs under your account at setup, at sign-in and every five minutes while you’re signed in. Append the same `--extensions-dir` option if you used a custom folder. Keep the repo in place while the task is enabled.

Check the last run with `Get-Content "$env:USERPROFILE\.codex_side_chat\desktop-auto.log"`. The task skips builds already patched or manually restored. If it patches an update while VS Code is open, reload the window.

To stop future checks, run `python .\inline-patch\desktop-auto.py disable`. Use the restore command above to remove the current patch.

## ✦ Tell us how it went

Try opening a disposable chat from Project History, then restore. Report successes or snags with your Windows version and architecture, VS Code and Codex extension versions, and the step that worked or failed. Include any error text with personal paths and chat content removed. [Share your results on GitHub](https://github.com/AndyDonegan/codex_side_chat/issues)

If you try automatic reapply, say whether a real Codex update was patched, a manually restored build stayed restored, and disabling stopped future checks. Include the relevant log output with personal paths removed.
