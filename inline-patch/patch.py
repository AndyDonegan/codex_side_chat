"""Apply or restore the Linux x64 Codex inline history test patch."""
import argparse
import fcntl
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory

source = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
mode = parser.add_mutually_exclusive_group()
mode.add_argument('--restore', action='store_true')
mode.add_argument('--auto', action='store_true', help='Patch only an installation without a recorded backup')
args = parser.parse_args()

extensions = Path.home() / '.vscode-server/extensions'
obsolete_file = extensions / '.obsolete'
obsolete = json.loads(obsolete_file.read_text()) if obsolete_file.is_file() else {}
installed = []
for path in extensions.glob('openai.chatgpt-*-linux-x64'):
    match = re.fullmatch(r'openai\.chatgpt-(\d+\.\d+\.\d+)-linux-x64', path.name)
    if match and not obsolete.get(path.name) and (path / 'out/extension.js').is_file():
        version = tuple(map(int, match[1].split('.')))
        installed.append((version, path))
if not installed and args.auto:
    raise SystemExit(0)
if not installed:
    raise SystemExit(f'No installed Linux x64 Codex extension found in {extensions}')
extension = max(installed)[1]
bundle = extension / 'out/extension.js'
backup = bundle.with_name('extension.js.before-project-history')


def patch_bundle():
    if args.auto and backup.exists():
        print(f'Skipped {extension.name}: this installation has already been handled.')
        return
    original = (backup if backup.exists() else bundle).read_bytes()
    text = original.decode()
    ready = 'if(l.type==="ready"){if(r==="sidebar"){'
    html = 't.html=await $$(this.extensionUri,t,this.webviewMetaTags(t)),s.start()'
    for anchor in (ready, html):
        if text.count(anchor) != 1:
            raise SystemExit('Unrecognised extension layout')
    text = text.replace(ready, ready + 'void require("./project-history/host.cjs").populate(t,yt,this.extensionUri.fsPath);')
    before = '<script type="module" crossorigin'
    assets = '<link rel="stylesheet" href="./project-history/history-panel.css"><script defer src="./project-history/history-panel.js"></script>'
    text = text.replace(html, 't.html=(await $$(this.extensionUri,t,this.webviewMetaTags(t))).replace(' + json.dumps(before) + ',r==="sidebar"?' + json.dumps(assets + before) + ':' + json.dumps(before) + '),s.start()')
    previous = text.encode()
    route = 'this.ideAppEntryLifecycle.handleDeepLink(t.toString(!0)),await ra()'
    if text.count(route) != 1:
        raise SystemExit('Unrecognised URI handler')
    refresh = 'if(r==="/project-history-refresh"){let p=this.codexWebviewProvider;if(p.sidebarView)await require("./project-history/host.cjs").populate(p.sidebarView.webview,require("vscode"),p.extensionUri.fsPath);return}'
    text = text.replace(route, refresh + route)
    before_delete = text.encode()
    delete_route = 'if(r.startsWith("/project-history-delete/")){let p=this.codexWebviewProvider;if(p.sidebarView)await require("./project-history/host.cjs").confirmDelete(p.sidebarView.webview,require("vscode"),p.extensionUri.fsPath,r,(id)=>p.codexMcpConnection.request("thread/delete",{threadId:id}));return}'
    text = text.replace(route, delete_route + route)
    before_new = text.encode()
    new_route = 'if(r.startsWith("/project-history-new/")){let p=this.codexWebviewProvider;if(p.sidebarView)await require("./project-history/host.cjs").newChat(p.sidebarView.webview,require("vscode"),r,p);return}'
    text = text.replace(route, new_route + route)
    before_usage = text.encode()
    usage = 'let c=Array.from(this.sidebarViews).find(d=>d.webview===t);'
    if text.count(usage) != 1:
        raise SystemExit('Unrecognised sidebar ready handler')
    text = text.replace(usage, usage + 'if(c)require("./project-history/host.cjs").watchUsage(c,this.codexMcpConnection);')
    patched = text.encode()
    if bundle.read_bytes() not in (original, previous, before_delete, before_new, before_usage, patched):
        raise SystemExit('Bundle changed since patch creation')
    if args.restore and not backup.exists():
        raise SystemExit('Already original')
    files = {source/'host.cjs': extension/'out/project-history/host.cjs',
             source.parent/'history.js': extension/'out/project-history/history.cjs'}
    for name in ('history-panel.js', 'history-panel.css'):
        files[source/name] = extension/'webview/project-history'/name
    with TemporaryDirectory(prefix='project-history-', dir=bundle.parent) as stage:
        temporary = Path(stage) / bundle.name
        temporary.write_bytes(original if args.restore else patched)
        subprocess.run(['node', '--check', temporary], check=True)
        temporary.chmod(bundle.stat().st_mode)
        if not args.restore:
            for src, dst in files.items():
                dst.parent.mkdir(exist_ok=True)
                shutil.copy2(src, dst)
        new_backup = not backup.exists()
        if new_backup:
            shutil.copy2(bundle, backup)
        try:
            temporary.replace(bundle)
        except OSError:
            if new_backup:
                backup.unlink(missing_ok=True)
            raise
    if args.restore:
        for dst in files.values():
            dst.unlink(missing_ok=True)
    if args.auto:
        print(f'Installed inline history patch for {extension.name}.')
    else:
        print('Restored original bundle.' if args.restore else 'Installed inline history test patch.')

directory_fd = os.open(bundle.parent, os.O_RDONLY | os.O_DIRECTORY)
try:
    fcntl.flock(directory_fd, fcntl.LOCK_EX)
    patch_bundle()
finally:
    os.close(directory_fd)
