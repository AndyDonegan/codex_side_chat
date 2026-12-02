![KAPOW! codex_side_chat in a yellow comic-book burst](../../docs/images/kapow-banner.webp)

# Windows · VS Code Desktop

**✦ Preview install.** Native Windows testing is still open. If you give it a spin, we'd love to hear how it went.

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

## ✦ Tell us how it went

Try opening a disposable chat from Project History, then restore. Report successes or snags with your Windows version and architecture, VS Code and Codex extension versions, and the step that worked or failed. Include any error text with personal paths and chat content removed. [Share your results on GitHub](https://github.com/AndyDonegan/codex_side_chat/issues)
