const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const history = require('./history.cjs');

const snapshots = new WeakMap();
const pending = new WeakSet();

const awaitingIndex = new WeakMap();
const latestRefresh = new WeakMap();
const statusViews = new WeakSet();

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

async function readActiveStatuses(request, chatIds) {
    const loaded = await request('thread/loaded/list', {});
    if (loaded?.error || !Array.isArray(loaded?.result?.data)) {
        throw new Error(loaded?.error?.message || 'Could not read live chat status from Codex.');
    }
    const ids = loaded.result.data.filter(id => !chatIds || chatIds.has(id));
    const statuses = await Promise.all(ids.map(async id => {
        const response = await request('thread/read', { threadId: id, includeTurns: false });
        const status = response?.result?.thread?.status;
        if (response?.error || !status?.type) {
            throw new Error(response?.error?.message || 'Could not read live chat status from Codex.');
        }
        return [id, status];
    }));
    return statuses.filter(([, status]) => status.type === 'active');
}

exports.watchStatus = function(view, connection, vscode) {
    if (statusViews.has(view)) return;
    statusViews.add(view);
    let disposed = false;
    let refreshing = false;
    let notification;
    const lookups = new Map();
    const webview = view.webview;
    const hasChat = id => snapshots.get(webview)?.some(project => project.chats.some(chat => chat.id === id));

    async function addStartedChat(id, turn, lookup) {
        // The first turn can arrive before Codex can read the saved thread.
        let thread;
        for (const wait of [0, 250, 750]) {
            if (wait) await delay(wait);
            if (lookups.get(id) !== lookup || hasChat(id)) return;
            const response = await connection.request('thread/read', { threadId: id, includeTurns: false })
                .catch(() => null);
            thread = response?.result?.thread;
            if (thread?.id === id) break;
        }
        if (thread?.id !== id || thread.ephemeral || thread.parentThreadId || !history.historySources.includes(thread.source)) return;

        const [project] = await panelProjects(vscode, [{
            ...thread, activityAt: turn?.startedAt || Math.floor(Date.now() / 1000)
        }]);
        if (lookups.get(id) !== lookup || hasChat(id)) return;
        const [chat] = project.chats;
        if (lookup.label) chat.label = lookup.label;
        await publishNewChat(webview, vscode, project, chat);
    }

    function handleNotification({ method, params }) {
        const id = params?.threadId;
        if (!history.validChatId(id)) return;
        if (method === 'turn/started' && vscode && !lookups.has(id) && !hasChat(id)) {
            const lookup = {};
            lookups.set(id, lookup);
            void addStartedChat(id, params.turn, lookup).catch(() => {}).finally(() => {
                if (lookups.get(id) === lookup) lookups.delete(id);
            });
        } else if (method === 'thread/archived' || method === 'thread/deleted') {
            lookups.delete(id);
            awaitingIndex.get(webview)?.delete(id);
        } else if (method === 'thread/name/updated' && vscode && params.threadName?.trim()) {
            const label = params.threadName.trim().split(/\r?\n/, 1)[0];
            const lookup = lookups.get(id);
            if (lookup) lookup.label = label;
            const chat = awaitingIndex.get(webview)?.get(id)?.chat;
            if (chat && chat.label !== label) {
                chat.label = label;
                void publish(webview, vscode, snapshots.get(webview)).then(undefined, () => {});
            }
        } else if (method === 'item/completed') {
            const update = history.questionUpdate(params.item);
            if (update) void webview.postMessage({
                type: 'local-project-history-question', id, ...update
            }).then(undefined, () => {});
        }
    }

    const refresh = async () => {
        if (disposed || refreshing) return;
        refreshing = true;
        try {
            notification?.dispose();
            notification = connection.registerInternalNotificationHandler(handleNotification);
            await view.webview.postMessage({ type: 'local-project-history-status-start' });
            const statuses = await readActiveStatuses((method, params) => connection.request(method, params))
                .catch(() => null);
            if (!disposed) await view.webview.postMessage({ type: 'local-project-history-status', statuses });
        } finally {
            refreshing = false;
        }
    };
    const update = () => void refresh().catch(() => {});
    const visibility = view.onDidChangeVisibility(() => { if (view.visible) update(); });
    view.onDidDispose(() => {
        disposed = true;
        lookups.clear();
        notification?.dispose();
        visibility.dispose();
        statusViews.delete(view);
    });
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

function publishNewChat(webview, vscode, project, chat, revealProject) {
    const additions = awaitingIndex.get(webview) || new Map();
    // Keep the new row visible if an overlapping refresh reads a stale index.
    additions.set(chat.id, { project, chat, expires: Date.now() + 60000 });
    awaitingIndex.set(webview, additions);
    const projects = snapshots.get(webview) || [];
    includeChat(projects, project, chat);
    return publish(webview, vscode, projects, revealProject);
}

async function panelProjects(vscode, chats) {
    const folders = (vscode.workspace.workspaceFolders || []).map(folder => folder.uri.fsPath);
    const groups = await history.groupChats(chats, folders);
    return groups.map(group => ({
        root: group.root,
        description: group.current ? 'Current workspace' : group.root && path.dirname(group.root),
        name: group.root ? path.basename(group.root) || group.root : 'Unknown project',
        scheme: vscode.env.uriScheme,
        chats: group.chats.map(chat => ({
            id: chat.id,
            activityAt: chat.activityAt || 0,
            questionIds: chat.questionIds,
            cwd: chat.cwd,
            label: (chat.name?.trim() || chat.preview?.trim() || 'Untitled chat').split(/\r?\n/, 1)[0]
        }))
    }));
}

exports.populate = async function(webview, vscode, extensionPath) {
    const refresh = Symbol();
    latestRefresh.set(webview, refresh);
    try {
        const override = vscode.workspace.getConfiguration('chatgpt').inspect('cliExecutable')?.globalValue;
        const binary = history.findCodex(extensionPath, override);
        const projects = await panelProjects(vscode, await history.listChats(binary));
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

exports.confirmChatAction = async function(webview, vscode, extensionPath, route, request) {
    const match = /^\/project-history-(delete|archive)\/(chat|project|selected)\/([A-Za-z0-9_,-]+)$/.exec(route);
    if (!match || pending.has(webview)) return;
    const [, action, kind, encoded] = match;
    const archive = action === 'archive';
    if (archive && kind === 'selected') return;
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
        const count = selection.length + (selection.length === 1 ? ' chat' : ' chats');
        title = kind === 'project' ? (archive ? 'Archive' : 'Permanently delete') + ' all ' + count + ' in “' + project.name + '”?' :
            'Delete “' + selection[0].label + '”?';
        description = project.root || 'Unknown project';
    }
    const effect = archive ?
        'Codex will archive these conversations and attempt to archive any agent threads they spawned.' :
        'This permanently deletes the selected conversations and any agent threads they spawned.';
    const detail = description + '\n\n' + effect;
    const confirm = archive ? 'Archive all' : 'Delete permanently';
    pending.add(webview);
    try {
        if (!archive || kind === 'project') {
            const answer = await vscode.window.showWarningMessage(title, { modal: true, detail }, confirm);
            if (answer !== confirm) return;
        }
        let completed = 0;
        try {
            const active = await readActiveStatuses(request, new Set(selection.map(chat => chat.id)));
            if (active.length) {
                void vscode.window.showWarningMessage('Wait for the affected chats to finish or answer their pending prompts before continuing.');
                return;
            }
            for (const chat of selection) {
                const reply = await request('thread/' + action, { threadId: chat.id });
                if (reply?.error || !reply?.result) throw new Error(reply?.error?.message || 'No confirmation from Codex.');
                awaitingIndex.get(webview)?.delete(chat.id);
                completed++;
            }
        } catch (error) {
            const operation = archive ? ' archives' : ' deletions';
            void vscode.window.showErrorMessage('Codex confirmed ' + completed + ' of ' + selection.length +
                operation + ' before stopping. ' + error.message);
        } finally {
            await exports.populate(webview, vscode, extensionPath);
        }
    } finally {
        pending.delete(webview);
    }
};

async function nameNewChat(provider, thread, prompt) {
    if (thread.name?.trim()) return thread.name.trim();
    const generated = await provider.threadMetadataGeneration.generateTitle({ prompt, cwd: thread.cwd })
        .catch(() => null);
    const name = generated?.title?.trim() || Array.from(prompt.trim().replace(/\s+/g, ' ')).slice(0, 60).join('').trimEnd();
    const connection = provider.codexMcpConnection;
    for (let attempt = 0; attempt < 2; attempt++) {
        const read = await connection.request('thread/read', { threadId: thread.id, includeTurns: false });
        if (read.error || read.result?.thread?.id !== thread.id) {
            throw new Error(read.error?.message || 'Could not verify the current chat name.');
        }
        const existing = read.result.thread.name?.trim();
        if (existing) return existing;
        const saved = await connection.request('thread/name/set', { threadId: thread.id, name });
        if (!saved.error && saved.result) return name;
        const reason = saved.error?.message || 'Codex did not confirm the name.';
        if (attempt || !/rollout.*is empty/i.test(reason)) throw new Error(reason);
        await new Promise(resolve => setTimeout(resolve, 500));
    }
}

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
        provider.navigateToRoute('/local/' + thread.id);
        await publishNewChat(webview, vscode, project, chat, project.root);
        try {
            chat.label = await nameNewChat(provider, thread, prompt);
        } catch (error) {
            void vscode.window.showWarningMessage('Chat created, but its name could not be saved. ' + error.message);
        }
        await exports.populate(webview, vscode, provider.extensionUri.fsPath);
    } catch (error) {
        void vscode.window.showErrorMessage('Could not start a chat in ' + project.root + '. ' + error.message);
    }
};
