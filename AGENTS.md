# Agent Instructions

Keep documentation concise. The implementation and the inspected Codex build are the authority for behaviour. This workflow follows the shared project conventions in `7ControlPanel-CurrentDevelopment`.

## Scope and research

- Work within the user's explicitly authorised scope and preserve their edits. Ask before an edit adds behaviour, changes an agreed design or affects an unrelated area. For exact replication, use the named source and only approved exceptions.
- Start with the [documentation index](docs/README.md), [ownership tracker](docs/documentation-update-tracker.md) and [current branch status](docs/branch/current-branch-history.md). Read the relevant reference and trace the path through the webview, host, patcher or App Server as needed before answering or editing. Distinguish source inspection, isolated checks and live VS Code results.
- When consulting another project, read its agent rules and maintained references first and identify the revision used. Keep the lookup read-only.
- Review the final diff for scope and accuracy. Explain non-obvious state, timing or compatibility decisions near the relevant code when needed. Keep real chat content, local session paths and account details out of tracked examples.

## Documentation ownership

- [README.md](README.md) owns the public overview and install, update and restore instructions.
- [Project reference](docs/reference/project-history.md) owns durable panel behaviour, data ownership and source entry points.
- [Work queue](docs/reviews/project-todo.md) owns open actions and active validation. Give each item a stable ID. Remove closed items and record their outcome in the changelog.
- [Changelog](docs/CHANGELOG.md) owns completed changes and their verification. [Current branch status](docs/branch/current-branch-history.md) owns the current baseline and compatibility context.
- Update the relevant owners only. If you add a maintained document, update the index and tracker to describe its purpose.

## Temporary generated files

- Save requested visuals, mockups, drafts and their disposable support files under `generated-temp/` at the repository root. Use a descriptive subfolder for each request, such as `generated-temp/project-history-mockup/`.
- Keep the entire folder safe to delete. Git ignores it. Keep maintained source and approved final assets in their designated project locations, and keep project code independent of files under `generated-temp/`.

## Validation

- Use `node --check` on changed JavaScript and `git diff --check` before hand-off. Check local documentation links when editing Markdown.
- Test patcher changes on isolated copies of the relevant Codex builds. Verify application, restoration and automatic skip as applicable. Apply to a live installation only when the user authorises it.
- Use fictional chats for browser fixtures and disposable chats for live archive and delete tests. Record which checks ran and what still needs live testing.

## Git and commit notes

- For every commit, update [Unreleased](docs/CHANGELOG.md#unreleased). On the next substantive commit, move the previous HEAD entry into dated history with its Git hash and date. Audit recent Git history before hand-off. Current HEAD may remain under Unreleased. Avoid a separate hash-only commit. Use release tags as immutable release identifiers when available.
- When asked for commit notes, review the intended diff and give one fenced, copyable block containing the subject, a blank line and the body. Describe the visible changes, meaningful compatibility details and verification. Commit or push only when requested.
- Before hand-off, check the tracker, changelog, open queue, affected references and links. Tell the user which documentation changed and report any verification gaps.
