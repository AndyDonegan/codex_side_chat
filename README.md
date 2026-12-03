# codex_side_chat

![KAPOW! codex_side_chat in a yellow comic-book burst](docs/images/kapow-banner.webp)

**A working add-on and a feature request for Codex.** I built `codex_side_chat` so anyone can try the full project history feature set on the verified Linux Server setup. I shared it with the Codex team as a practical demo. I’d love to see them build their own simple project history panel into the official VS Code extension so everyone can use it.

If built-in project history would make Codex better for you, please give the request a 👍. [Support the Codex feature request](https://github.com/openai/codex/issues/65260)

**That Codex chat you need? It’s right where you left it.** Find your chats by project, jump back in with a click, and start new work in the right folder. It all happens in a resizable panel inside the Codex sidebar.

An unofficial add-on for the **OpenAI Codex extension in VS Code**. It reads locally indexed, unarchived chats through Codex. Your conversations stay in Codex.

[Install](#install) · [See the controls](#the-controls-at-a-glance)

[![Project history inside the Codex sidebar with grouped chats, sorting, chat ages and the usage footer](docs/images/project-history-sparkles.png)](docs/images/project-history.png)

*The screenshots show the panel with fictional chats and sample usage. Click either one for the original.*

## The controls at a glance

| What you can do | Where to find it |
| --- | --- |
| **Jump back into any project** | Click a project title to expand or collapse it, then click a chat to reopen it. Git subfolders and linked worktrees group under their main checkout when Git can resolve it. |
| **Start a chat in the right folder** | Click the project’s **+**. The panel saves a generated title or uses the opening message if title generation fails. Chats started in the Codex window join the list after their first message. |
| **Put recent work front and centre** | Use **≡** to sort projects by activity, name, or custom drag order. Hide chats older than seven days, or use **See all** to expand a long list. The activity dot fades with time since the last turn. |
| **See who’s waiting on you** | A spinner appears when a turn starts. **?** means the chat is waiting for input or approval. |
| **Clear out finished work** | Archive or delete one chat or a whole project’s listed chats. Tick idle chats to delete a selection from the project’s right-click menu. Project archives and permanent deletes ask for confirmation. Active chats are protected. |
| **Make room when you need it** | Click **◧** to show or hide history, drag the divider to resize it, or click **↻** to refresh. |
| **Check your Codex allowance** | The footer shows the remaining allowance and reset time for each window Codex reports. It refreshes once a minute while the sidebar is visible. |

## ✦ Give your projects some colour

Set defaults for folder icons, project titles and chats under **⚙**. Right-click a project title to colour its icon or title independently, or right-click a chat to colour that row. Preview changes live, paste or copy a hex value, and reset any override to its default.

[![Chat colour picker with a hue slider, a hex field and the seven-day activity fade preview](docs/images/colour-settings-sparkles.png)](docs/images/colour-settings.png)

## Install

**✦ Pick your platform.** Clone this repo or choose **Code → Download ZIP** on GitHub and extract it. Each guide has its own install and restore commands.

| Where you use Codex | Guide | Status |
| --- | --- | --- |
| VS Code on Windows | [Windows](install/windows/README.md) | Preview |
| VS Code on macOS | [macOS](install/macos/README.md) | Preview |
| VS Code on Linux Desktop | [Linux Desktop](install/linux-desktop/README.md) | Preview |
| VS Code Server on Linux x64 | [Linux Server](install/linux-server/README.md) | Verified |

**Desktop previews.** We haven’t yet tested install, restore or automatic reapply in VS Code on Windows, macOS or Linux Desktop. If you try one of these guides, we’d love to hear what worked and where you got stuck. [Share your results on GitHub](https://github.com/AndyDonegan/codex_side_chat/issues)

If this puts a long-lost chat back at your fingertips, give the repo a **★**.

See the [documentation index](docs/README.md) for the project reference, changelog and work queue.
