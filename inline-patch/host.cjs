const path = require('node:path');
const history = require('./history.cjs');

const snapshots = new WeakMap();
const pending = new WeakSet();

const awaitingIndex = new WeakMap();
const latestRefresh = new WeakMap();

function publish(webview, vscode, projects, revealProject) {
    snapshots.set(webview, projects);
    return webview.postMessage({ type: 'local-project-history-list', scheme: vscode.env.uriScheme, projects, revealProject });
}

const usageViews = new WeakMap();

function usageWindows(result) {
    const limits = result?.rateLimitsByLimitId?.codex ?? result?.rateLimits;
    return [limits?.primary, limits?.secondary].filter(window => Number.isFinite(window?.usedPercent))
        .map(window => ({
            remaining: Math.round(Math.min(100, Math.max(0, 100 - window.usedPercent))),
            minutes: Number.isFinite(window.windowDurationMins) && window.windowDurationMins > 0
                ? window.windowDurationMins : null,
            resetsAt: Number.isFinite(window.resetsAt) && window.resetsAt > 0 && window.resetsAt < 8.64e12
                ? window.resetsAt : null
        }));
}

exports.watchUsage = function(view, connection) {
    if (usageViews.has(view)) return usageViews.get(view)();
    let disposed = false;
    let pending = false;
    let timer;

    async function refresh() {
        if (disposed || !view.visible || pending) return;
        clearTimeout(timer);
        pending = true;
        let windows = [];
        try {
            const response = await connection.request('account/rateLimits/read');
            windows = usageWindows(response?.result);
        } catch {
            // The current login or server may not expose account limits.
        }
        if (!disposed) {
            try {
                await view.webview.postMessage({ type: 'local-project-history-usage', windows });
            } finally {
                pending = false;
                if (view.visible) timer = setTimeout(update, 60000);
            }
        }
    }
    const visibility = view.onDidChangeVisibility(() => {
        if (view.visible) update();
        else clearTimeout(timer);
    });
    view.onDidDispose(() => {
        disposed = true;
        clearTimeout(timer);
        visibility.dispose();
        usageViews.delete(view);
    });
    const update = () => void refresh().catch(() => {});
    usageViews.set(view, update);
    update();
};

function includeChat(projects, project, chat) {
    const group = projects.find(entry => entry.root === project.root);
    if (group) {
        group.chats = [chat, ...group.chats.filter(entry => entry.id !== chat.id)]
            .sort((a, b) => b.activityAt - a.activityAt);
    } else {
        projects.push({ ...project, chats: [chat] });
    }
}

exports.populate = async function(webview, vscode, extensionPath) {
    const refresh = Symbol();
    latestRefresh.set(webview, refresh);
    try {
        const override = vscode.workspace.getConfiguration('chatgpt').inspect('cliExecutable')?.globalValue;
        const binary = history.findCodex(extensionPath, override);
        const folders = (vscode.workspace.workspaceFolders || []).map(folder => folder.uri.fsPath);
        const groups = await history.groupChats(await history.listChats(binary), folders);
        const projects = groups.map(group => ({
            root: group.root,
            description: group.current ? 'Current workspace' : group.root && path.dirname(group.root),
            name: group.root ? path.basename(group.root) || group.root : 'Unknown project',
            scheme: vscode.env.uriScheme,
            chats: group.chats.map(chat => ({
                id: chat.id,
                activityAt: chat.activityAt || 0,
                cwd: chat.cwd,
                label: (chat.name?.trim() || chat.preview?.trim() || 'Untitled chat').split(/\r?\n/, 1)[0]
            }))
        }));
        if (latestRefresh.get(webview) !== refresh) return;
        const additions = awaitingIndex.get(webview);
        if (additions?.size) {
            const indexed = new Set(projects.flatMap(group => group.chats.map(chat => chat.id)));
            for (const [id, entry] of additions) {
                if (indexed.has(id) || Date.now() >= entry.expires) additions.delete(id);
                else includeChat(projects, entry.project, entry.chat);
            }
        }
        await publish(webview, vscode, projects);
    } catch {
        if (latestRefresh.get(webview) === refresh && !snapshots.has(webview)) {
            await webview.postMessage({ type: 'local-project-history-list', scheme: vscode.env.uriScheme, error: true }).catch(() => {});
        }
    }
};

exports.confirmDelete = async function(webview, vscode, extensionPath, route, deleteThread) {
    const match = /^\/project-history-delete\/(chat|project|selected)\/([A-Za-z0-9_,-]+)$/.exec(route);
    if (!match || pending.has(webview)) return;
    const [, kind, encoded] = match;
    const ids = new Set(encoded.split(','));
    if (ids.has('') || (kind !== 'selected' && ids.size !== 1)) return;
    const projects = snapshots.get(webview) || [];
    let selection, title, description;
    if (kind === 'selected') {
        selection = projects.flatMap(project => project.chats.filter(chat => ids.has(chat.id)));
        if (selection.length !== ids.size) {
            void vscode.window.showErrorMessage('The selected chats have changed. Refresh history and check the selection.');
            return;
        }
        title = 'Permanently delete ' + selection.length + ' selected ' + (selection.length === 1 ? 'chat?' : 'chats?');
        description = selection.slice(0, 8).map(chat => chat.label).join('\n');
        if (selection.length > 8) description += '\n… and ' + (selection.length - 8) + ' more';
    } else {
        const project = projects.find(group => group.chats.some(chat => chat.id === encoded));
        if (!project || (kind === 'project' && !project.root)) return;
        selection = kind === 'project' ? project.chats : project.chats.filter(chat => chat.id === encoded);
        title = kind === 'project' ? 'Delete all ' + selection.length + ' listed chats for this project?' :
            'Delete “' + selection[0].label + '”?';
        description = project.root || 'Unknown project';
    }
    const detail = description + '\n\nThis permanently deletes the selected conversations and any agent threads they spawned.';
    pending.add(webview);
    try {
        const answer = await vscode.window.showWarningMessage(title, { modal: true, detail }, 'Delete permanently');
        if (answer !== 'Delete permanently') return;
        let removed = 0;
        try {
            for (const chat of selection) {
                const reply = await deleteThread(chat.id);
                if (reply?.error || !reply?.result) throw new Error(reply?.error?.message || 'No confirmation from Codex.');
                awaitingIndex.get(webview)?.delete(chat.id);
                removed++;
            }
        } catch (error) {
            void vscode.window.showErrorMessage('Codex confirmed ' + removed + ' of ' + selection.length +
                ' deletions before stopping. ' + error.message);
        } finally {
            await exports.populate(webview, vscode, extensionPath);
        }
    } finally {
        pending.delete(webview);
    }
};

exports.newChat = async function(webview, vscode, route, provider) {
    const match = /^\/project-history-new\/([A-Za-z0-9_-]+)$/.exec(route);
    const project = match && snapshots.get(webview)?.find(group => group.chats.some(chat => chat.id === match[1]));
    if (!project?.root) return;
    try {
        const folder = await require('node:fs/promises').stat(project.root);
        if (!folder.isDirectory()) throw new Error('The project path is not a folder.');
        // Empty threads cannot be resumed in the native chat pane until their first turn exists.
        const prompt = await vscode.window.showInputBox({
            title: 'New Codex chat in ' + project.name,
            prompt: 'First message for ' + project.root,
            placeHolder: 'Ask Codex…',
            validateInput: text => text.trim() ? undefined : 'Enter a message.'
        });
        if (!prompt?.trim()) return;
        const response = await provider.codexMcpConnection.request('thread/start', { cwd: project.root });
        if (response.error) throw new Error(response.error.message);
        const thread = response.result?.thread;
        if (!history.validChatId(thread?.id) || thread.cwd !== project.root) {
            throw new Error('Codex did not return a conversation in the selected folder.');
        }
        const turn = await provider.codexMcpConnection.request('turn/start', {
            threadId: thread.id,
            cwd: project.root,
            input: [{ type: 'text', text: prompt, text_elements: [] }]
        });
        if (turn.error || !turn.result?.turn) throw new Error(turn.error?.message || 'Codex did not start the turn.');
        const chat = {
            id: thread.id, cwd: thread.cwd, activityAt: turn.result.turn.startedAt || Math.floor(Date.now() / 1000),
            label: (thread.name?.trim() || prompt.trim()).split(/\r?\n/, 1)[0]
        };
        const additions = awaitingIndex.get(webview) || new Map();
        // Bridge a temporarily stale index. Expiry lets an external deletion win on later refreshes.
        additions.set(chat.id, { project, chat, expires: Date.now() + 60000 });
        awaitingIndex.set(webview, additions);
        const projects = snapshots.get(webview) || [];
        includeChat(projects, project, chat);
        provider.navigateToRoute('/local/' + thread.id);
        await publish(webview, vscode, projects, project.root);
        await exports.populate(webview, vscode, provider.extensionUri.fsPath);
    } catch (error) {
        void vscode.window.showErrorMessage('Could not start a chat in ' + project.root + '. ' + error.message);
    }
};
