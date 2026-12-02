'use strict';

const { spawn, execFile } = require('node:child_process');
const { createReadStream, existsSync } = require('node:fs');
const { stat } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { promisify } = require('node:util');

const run = promisify(execFile);
const codexExtensionId = 'openai.chatgpt';
const historySources = ['cli', 'vscode', 'appServer'];
const questionCache = new Map();
const questionReplyTag = '<send_user_message_question_reply>';

function questionUpdate(item) {
    if (['agentMessage', 'AgentMessage'].includes(item?.type) && item.delivery === 'async' &&
        typeof item.id === 'string' && Array.isArray(item.questions) && item.questions.length) {
        return { asked: item.questions.map((_, index) => JSON.stringify(['request_user_input_async', item.id, index])) };
    }
    if (['agentMessage', 'AgentMessage'].includes(item?.type) && item.phase === 'final_answer' && !item.questions?.length) {
        return { reset: true };
    }
    if (!['userMessage', 'UserMessage'].includes(item?.type) || !Array.isArray(item.content)) return;
    const text = item.content.map(input => input?.text).filter(value => typeof value === 'string').join('\n');
    const start = text.lastIndexOf(questionReplyTag);
    if (start < 0) return { reset: true };
    const end = text.indexOf('</send_user_message_question_reply>', start);
    if (end < 0) return;
    try {
        const payload = JSON.parse(text.slice(start + questionReplyTag.length, end));
        const answered = (Array.isArray(payload) ? payload : [payload])
            .map(reply => reply?.questionItemId).filter(id => typeof id === 'string');
        if (answered.length) return { answered };
    } catch {
        // Ignore a quoted or incomplete reply marker.
    }
}

async function readPendingQuestions(filename) {
    if (typeof filename !== 'string' || !path.isAbsolute(filename)) return [];
    try {
        const { mtimeMs, size } = await stat(filename);
        const cached = questionCache.get(filename);
        if (cached?.mtimeMs === mtimeMs && cached.size === size) return cached.ids;
        const ids = new Set();
        const lines = readline.createInterface({ input: createReadStream(filename), crlfDelay: Infinity });
        for await (const line of lines) {
            if (!line.includes('"questions"') && !(ids.size && (line.includes('"role":"user"') ||
                line.includes('"final_answer"') || line.includes('"UserMessage"') ||
                /"type":"(?:task_complete|task_started|turn_aborted)"/.test(line)))) continue;
            let entry;
            try { entry = JSON.parse(line); } catch { continue; }
            const payload = entry.payload;
            if (entry.type === 'event_msg' && ['task_started', 'task_complete', 'turn_aborted'].includes(payload?.type)) {
                ids.clear();
                continue;
            }
            const item = entry.type === 'event_msg' && payload?.type === 'item_completed' ? payload.item :
                entry.type === 'response_item' && payload?.role === 'user' ? { ...payload, type: 'userMessage' } : undefined;
            const update = questionUpdate(item);
            if (update?.reset) ids.clear();
            if (update?.asked) for (const id of update.asked) ids.add(id);
            if (update?.answered) for (const id of update.answered) ids.delete(id);
        }
        const result = [...ids];
        questionCache.set(filename, { mtimeMs, size, ids: result });
        return result;
    } catch {
        // The rollout may be relocating or unavailable while history is being refreshed.
        return [];
    }
}

function findCodex(extensionPath, configuredPath) {
    if (configuredPath) {
        return configuredPath;
    }

    const machine = { x64: 'x86_64', arm64: 'aarch64' }[process.arch];
    const platform = { win32: 'windows', darwin: 'darwin', linux: 'linux' }[process.platform];
    const filename = process.platform === 'win32' ? 'codex.exe' : 'codex';
    if (extensionPath && machine && platform) {
        const bundled = path.join(extensionPath, 'bin', platform + '-' + machine, filename);
        if (existsSync(bundled)) {
            return bundled;
        }
    }
    return filename;
}

async function listChats(executable) {
    const child = spawn(executable, ['app-server', '--stdio'], {
        cwd: os.homedir(),
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true
    });
    const lines = readline.createInterface({ input: child.stdout });
    let nextId = 0;
    let pending;
    let failure;

    function stop(error) {
        failure = error;
        pending?.reject(error);
        pending = undefined;
    }

    child.on('error', () => stop(new Error('Could not launch the Codex app server.')));
    child.stdin.on('error', () => stop(new Error('Could not write to the Codex app server.')));
    lines.on('close', () => stop(new Error('The Codex app server closed before replying.')));
    lines.on('line', line => {
        let message;
        try {
            message = JSON.parse(line);
        } catch {
            return;
        }
        if (!pending || message?.id !== pending.id) {
            return;
        }
        const request = pending;
        pending = undefined;
        if (message.error) {
            const error = new Error('Codex rejected ' + request.method + ' (' + message.error.code + ').');
            error.rpcCode = message.error.code;
            request.reject(error);
        } else {
            request.resolve(message.result);
        }
    });

    async function request(method, params) {
        if (failure) {
            throw failure;
        }
        const id = ++nextId;
        const timer = setTimeout(() => stop(new Error('Codex timed out while reading chat history.')), 20000);
        try {
            return await new Promise((resolve, reject) => {
                pending = { id, method, resolve, reject };
                child.stdin.write(JSON.stringify({ id, method, params }) + '\n');
            });
        } finally {
            clearTimeout(timer);
        }
    }

    try {
        await request('initialize', { clientInfo: { name: 'codex_side_chat', version: '0.1.0' } });
        child.stdin.write('{"method":"initialized"}\n');

        const chats = [];
        const cursors = new Set();
        let cursor;
        do {
            const page = await request('thread/list', {
                cursor,
                limit: 100,
                sortKey: 'updated_at',
                modelProviders: [],
                sourceKinds: historySources,
                useStateDbOnly: true
            });
            if (!Array.isArray(page?.data)) {
                throw new Error('Codex returned an invalid chat history page.');
            }
            chats.push(...page.data);
            cursor = page.nextCursor;
            if (cursor && cursors.has(cursor)) {
                throw new Error('Codex repeated a chat history page.');
            }
            cursors.add(cursor);
        } while (cursor);
        // Thread metadata also changes on resume and settings updates. Read only
        // the latest turn header so those writes never count as conversation work.
        for (const chat of chats) {
            chat.questionIds = await readPendingQuestions(chat.path);
            try {
                const page = await request('thread/turns/list', {
                    threadId: chat.id, limit: 1, sortDirection: 'desc', itemsView: 'notLoaded'
                });
                const turn = page.data[0];
                chat.activityAt = Math.max(turn?.startedAt || 0, turn?.completedAt || 0);
            } catch (error) {
                // A thread can disappear between listing it and reading its turns.
                if (error.rpcCode === undefined || error.rpcCode === -32601) throw error;
                chat.activityAt = 0;
            }
        }
        return chats;
    } finally {
        child.stdin.end();
        lines.close();
        child.kill();
    }
}

function isWithin(parent, child) {
    const relative = path.relative(parent, child);
    return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

async function projectRoot(directory, workspaceFolders) {
    try {
        // Linked Git worktrees share the main checkout's .git directory.
        const { stdout } = await run('git', [
            '-C', directory, 'rev-parse', '--path-format=absolute', '--git-common-dir', '--show-toplevel'
        ], { timeout: 2500, windowsHide: true });
        const [common, root] = stdout.trimEnd().split(/\r?\n/);
        return path.basename(common) === '.git' ? path.dirname(common) : root;
    } catch {
        return workspaceFolders.find(folder => isWithin(folder, directory)) ?? directory;
    }
}

async function groupChats(chats, folders) {
    const workspaceFolders = folders.map(folder => path.normalize(folder)).sort((a, b) => b.length - a.length);
    const records = chats.filter(chat => chat && !chat.ephemeral && validChatId(chat.id));
    const directories = [...new Set([...workspaceFolders, ...records
        .map(chat => chat.cwd)
        .filter(cwd => typeof cwd === 'string' && path.isAbsolute(cwd))
        .map(cwd => path.normalize(cwd))])];

    const roots = new Map();
    for (let index = 0; index < directories.length; index += 12) {
        await Promise.all(directories.slice(index, index + 12).map(async directory => {
            roots.set(directory, await projectRoot(directory, workspaceFolders));
        }));
    }
    const currentProjects = new Set(workspaceFolders.map(folder => roots.get(folder)));
    const groups = new Map();
    const seen = new Set();
    for (const chat of records) {
        if (seen.has(chat.id)) {
            continue;
        }
        seen.add(chat.id);
        const root = typeof chat.cwd === 'string' ? roots.get(path.normalize(chat.cwd)) : undefined;
        if (!groups.has(root)) {
            groups.set(root, { root, current: currentProjects.has(root), chats: [] });
        }
        groups.get(root).chats.push(chat);
    }

    const projects = [...groups.values()];
    for (const project of projects) {
        project.chats.sort((a, b) => (b.activityAt ?? 0) - (a.activityAt ?? 0));
    }
    return projects.sort((a, b) => Number(b.current) - Number(a.current) ||
        (b.chats[0].activityAt ?? 0) - (a.chats[0].activityAt ?? 0));
}

function validChatId(id) {
    return typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id);
}

module.exports = {
    codexExtensionId, findCodex, listChats, groupChats, validChatId, questionUpdate, readPendingQuestions, historySources
};
