# Project work queue

Track open actions and validation here. Record completed outcomes in the [changelog](../CHANGELOG.md).

- **HISTORY-004** Verify the working spinner and a structured question in live VS Code on Codex `26.1123.101703` after applying the updated panel.
- **INSTALL-001** Verify native Windows install and restore from the [preview guide](../../install/windows/README.md), including a custom folder with spaces.
- **INSTALL-002** Verify native macOS install and restore from the [preview guide](../../install/macos/README.md) on Apple Silicon and Intel.
- **INSTALL-003** Verify native Linux Desktop install and restore from the [preview guide](../../install/linux-desktop/README.md).

For each platform, record the OS, architecture, VS Code and Codex build, and whether the panel appears, opens a disposable chat and disappears after restore.

- **AUTO-001** Verify Windows Task Scheduler runs at sign-in and on its repeat interval.
- **AUTO-002** Verify the macOS LaunchAgent runs at sign-in and on its repeat interval.
- **AUTO-003** Verify the Linux Desktop user service starts with the user manager and runs when VS Code updates the extension registry.

For each automatic reapply check, confirm a real Codex update is picked up, a manually restored build stays restored, and disabling the scheduler stops further runs.
