"""Enable or disable automatic reapply for local VS Code."""

import argparse
import csv
from datetime import datetime, timedelta
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET

SOURCE = Path(__file__).resolve().parent
TARGETS = {'win32': 'windows', 'darwin': 'macos', 'linux': 'linux-desktop'}
TASK = 'codex_side_chat-desktop-auto'
INTERVAL_MINUTES = 5


def checked(*command):
    return subprocess.run(command, check=True)


def patch_command(target, extensions, python, node):
    return [str(python), '-X', 'utf8', str(SOURCE / 'patch.py'), '--target', target, '--auto',
            '--extensions-dir', str(extensions), '--node', str(node)]


def windows_task(sid, launcher, arguments):
    task = ET.Element('Task', xmlns='http://schemas.microsoft.com/windows/2004/02/mit/task', version='1.3')
    triggers = ET.SubElement(task, 'Triggers')
    logon = ET.SubElement(triggers, 'LogonTrigger')
    ET.SubElement(logon, 'UserId').text = sid
    periodic = ET.SubElement(triggers, 'TimeTrigger')
    start = datetime.now().astimezone() + timedelta(minutes=1)
    ET.SubElement(periodic, 'StartBoundary').text = start.isoformat(timespec='seconds')
    repeat = ET.SubElement(periodic, 'Repetition')
    ET.SubElement(repeat, 'Interval').text = f'PT{INTERVAL_MINUTES}M'
    principals = ET.SubElement(task, 'Principals')
    principal = ET.SubElement(principals, 'Principal', id='CurrentUser')
    ET.SubElement(principal, 'UserId').text = sid
    ET.SubElement(principal, 'LogonType').text = 'InteractiveToken'
    ET.SubElement(principal, 'RunLevel').text = 'LeastPrivilege'
    settings = ET.SubElement(task, 'Settings')
    ET.SubElement(settings, 'MultipleInstancesPolicy').text = 'IgnoreNew'
    ET.SubElement(settings, 'DisallowStartIfOnBatteries').text = 'false'
    ET.SubElement(settings, 'StopIfGoingOnBatteries').text = 'false'
    actions = ET.SubElement(task, 'Actions', Context='CurrentUser')
    action = ET.SubElement(actions, 'Exec')
    ET.SubElement(action, 'Command').text = str(launcher)
    ET.SubElement(action, 'Arguments').text = subprocess.list2cmdline(arguments)
    return ET.ElementTree(task)


def configure_windows(enable, job):
    account = subprocess.check_output(['whoami', '/user', '/fo', 'csv', '/nh'],
                                      encoding='ascii', errors='replace')
    _, sid = next(csv.reader(account.splitlines()))
    name = f'{TASK}-{sid}'
    if not enable:
        checked('schtasks', '/Delete', '/TN', name, '/F')
        return
    launcher = Path(job[0])
    windowless = launcher.with_name('pythonw.exe')
    with TemporaryDirectory(prefix=TASK) as directory:
        xml = Path(directory) / 'task.xml'
        windows_task(sid, windowless if windowless.is_file() else launcher, job[1:]).write(
            xml, encoding='utf-16', xml_declaration=True)
        checked('schtasks', '/Create', '/TN', name, '/XML', str(xml), '/F')
    checked('schtasks', '/Run', '/TN', name)


def configure_macos(enable, home, job):
    label = 'com.codex-side-chat.desktop-auto'
    path = home / 'Library/LaunchAgents' / f'{label}.plist'
    domain = f'gui/{os.getuid()}'
    service = f'{domain}/{label}'
    launchctl = '/bin/launchctl'
    if not enable:
        checked(launchctl, 'bootout', service)
        path.unlink(missing_ok=True)
        return
    if path.exists():
        raise SystemExit('The LaunchAgent already exists. Disable it before enabling it again.')
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('xb') as config:
        plistlib.dump({'Label': label, 'ProgramArguments': job, 'RunAtLoad': True,
                       'StartInterval': INTERVAL_MINUTES * 60}, config)
    try:
        checked('/usr/bin/plutil', '-lint', str(path))
        checked(launchctl, 'bootstrap', domain, str(path))
    except subprocess.CalledProcessError:
        path.unlink()
        raise


def systemd_arg(value):
    return '"' + value.replace('\\', '\\\\').replace('"', '\\"').replace('%', '%%').replace('$', '$$') + '"'


def configure_linux(enable, home, job, extensions):
    config_home = Path(os.environ.get('XDG_CONFIG_HOME') or home / '.config')
    units = config_home / 'systemd/user'
    path = units / f'{TASK}.path'
    service = units / f'{TASK}.service'
    systemctl = ('systemctl', '--user')
    if not enable:
        checked(*systemctl, 'disable', '--now', path.name)
        checked(*systemctl, 'disable', service.name)
        path.unlink(missing_ok=True)
        service.unlink(missing_ok=True)
        checked(*systemctl, 'daemon-reload')
        return
    subprocess.run((*systemctl, 'show-environment'), stdout=subprocess.DEVNULL, check=True)
    registry = str(extensions / 'extensions.json').replace('%', '%%')
    command = ' '.join(map(systemd_arg, job))
    units.mkdir(parents=True, exist_ok=True)
    path.write_text('[Path]\nPathChanged=' + registry + '\n\n[Install]\nWantedBy=default.target\n',
                    encoding='utf-8')
    service.write_text('[Service]\nType=oneshot\nExecStart=' + command +
                       '\n\n[Install]\nWantedBy=default.target\n', encoding='utf-8')
    checked(*systemctl, 'daemon-reload')
    checked(*systemctl, 'enable', '--now', path.name, service.name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('enable', 'disable', 'run'))
    parser.add_argument('--extensions-dir', type=Path)
    parser.add_argument('--node', type=Path)
    args = parser.parse_args()
    target = TARGETS.get(sys.platform)
    if target is None:
        parser.error('Automatic reapply is available on Windows, macOS and Linux Desktop.')

    home = Path.home()
    extensions = (args.extensions_dir or home / '.vscode/extensions').expanduser().resolve()
    log = home / '.codex_side_chat' / 'desktop-auto.log'
    if args.action == 'run':
        if not args.node:
            parser.error('The scheduled run requires its saved Node.js path.')
        python = Path(sys.executable)
        # Launch Windows jobs without a console, then redirect the console patcher into the log.
        if os.name == 'nt' and python.name.lower() == 'pythonw.exe':
            python = python.with_name('python.exe')
        command = patch_command(target, extensions, python, args.node)
        log.parent.mkdir(parents=True, exist_ok=True)
        with log.open('w', encoding='utf-8') as output:
            print(f'Automatic reapply check at {datetime.now().astimezone().isoformat(timespec="seconds")}',
                  file=output, flush=True)
            windows_flags = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
            try:
                result = subprocess.run(command, stdout=output, stderr=subprocess.STDOUT, creationflags=windows_flags)
            except OSError as error:
                print(str(error), file=output)
                return 1
            print(f'Exit status: {result.returncode}', file=output)
        return result.returncode

    enable = args.action == 'enable'
    job = []
    if enable:
        node = shutil.which(str(args.node) if args.node else 'node')
        if not node or not extensions.is_dir():
            parser.error('Install Codex first and verify Node.js and the extensions folder.')
        log.parent.mkdir(parents=True, exist_ok=True)
        job = [sys.executable, str(SOURCE / 'desktop-auto.py'), 'run',
               '--extensions-dir', str(extensions), '--node', str(Path(node).resolve())]
        if any('\n' in arg or '\r' in arg for arg in job):
            parser.error('Scheduler paths must fit on a single line.')

    if target == 'windows':
        configure_windows(enable, job)
    elif target == 'macos':
        configure_macos(enable, home, job)
    else:
        configure_linux(enable, home, job, extensions)
    print(f'Automatic reapply {args.action}d. Log: {log}')
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (OSError, subprocess.CalledProcessError) as error:
        raise SystemExit(f'Automatic reapply: {error}') from error
