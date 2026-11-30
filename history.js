'use strict';

const { spawn, execFile } = require('node:child_process');
const { existsSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { promisify } = require('node:util');

const run = promisify(execFile);
const codexExtensionId = 'openai.chatgpt';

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
        await request('initialize', { clientInfo: { name: 'code_chat_history', version: '0.1.0' } });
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
                sourceKinds: ['cli', 'vscode', 'appServer'],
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

module.exports = { codexExtensionId, findCodex, listChats, groupChats, validChatId };
