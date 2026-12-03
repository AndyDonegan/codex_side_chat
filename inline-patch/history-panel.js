(() => {
    const rail = document.createElement('aside');
    rail.id = 'project-history-rail';
    rail.setAttribute('aria-label', 'Project chat history');
    const button = document.createElement('button');
    button.textContent = '◧';
    button.title = 'Toggle project chat history';
    button.setAttribute('aria-label', button.title);
    const palette = new Map([
        ['Cream', '#f2d9a7'], ['Yellow', '#e9be57'], ['Orange', '#e39462'],
        ['Pink', '#df95b2'], ['Purple', '#b3a1e2'], ['Blue', '#89b9e8'],
        ['Teal', '#70c7c0'], ['Green', '#a0c77b'], ['Grey', '#a8adb6']
    ]);
    const secondsPerDay = 86400;
    const fadeDays = 7;
    const fadeSeconds = fadeDays * secondsPerDay;
    const colourStorageKey = 'projectHistoryColours';
    let colours = readColours();

    function readColours() {
        try {
            const saved = JSON.parse(localStorage.getItem(colourStorageKey));
            return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
        } catch {
            return {};
        }
    }
    const families = ['Red', 'Vermilion', 'Orange', 'Amber', 'Yellow', 'Lime', 'Green', 'Mint', 'Cyan', 'Blue', 'Violet', 'Pink'];
    const hues = [0, 13, 28, 45, 59, 91, 129, 163, 191, 217, 261, 314];
    const palettes = {
        Normal: [[88, 76], [96, 62], [100, 50], [89, 36]],
        Pastel: [[72, 90], [73, 84], [70, 77], [58, 69]]
    };
    for (const [mode, shades] of Object.entries(palettes)) {
        for (const [row, [saturation, lightness]] of shades.entries()) {
            for (const [column, family] of families.entries()) {
                const key = mode + ' ' + family + ' ' + (row + 1);
                const colour = 'hsl(' + hues[column] + ' ' + saturation + '% ' + lightness + '%)';
                palette.set(key, colour);
            }
        }
    }
    function colourValue(key) {
        return /^#[0-9a-f]{6}$/i.test(key) ? key : palette.get(key);
    }
    function hsvHex(h, s, v) {
        const channel = offset => {
            const k = (offset + h / 60) % 6;
            const level = v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
            return Math.round(255 * level).toString(16).padStart(2, '0');
        };
        return '#' + channel(5) + channel(3) + channel(1);
    }
    function colourPicker(label, selected, choose, showAge, previewSelector, previewProperty) {
        const element = document.createElement('div');
        element.className = 'history-picker';
        element.innerHTML = `
            <header><strong>Colour picker</strong><button type="button" class="dismiss" aria-label="Close colour picker">×</button></header>
            <div class="colour-plane"><div class="current-colour"></div><div class="colour-field" aria-label="Saturation and brightness"><i></i></div></div>
            <input type="range" class="colour-hue" aria-label="Hue" min="0" max="360" step="1">
            <fieldset><legend>HEX</legend><input class="hex-value" aria-label="Hex colour" spellcheck="false" autocomplete="off">
            <button class="copy-hex" type="button" aria-label="Copy hex colour" title="Copy hex colour">⧉</button></fieldset>`;
        element.querySelector('header strong').textContent = label;
        const liveStyle = document.createElement('style');
        element.append(liveStyle);
        function previewHistory() {
            liveStyle.textContent = previewSelector + ' { ' + previewProperty + ': ' + input.value + ' !important; }';
        }
        const field = element.querySelector('.colour-field');
        const slider = element.querySelector('.colour-hue');
        const input = element.querySelector('.hex-value');
        const preview = document.createElement('div');
        if (showAge) {
            preview.className = 'history-chat-preview';
            for (let day = 0; day <= fadeDays; day++) {
                const sample = document.createElement('span');
                sample.textContent = day ? day + 'd' : 'Today';
                const opacity = opacityForAge(day);
                sample.style.setProperty('--history-opacity', opacity);
                sample.title = sample.textContent + ' · ' + Math.round(100 * opacity) + '% opacity';
                preview.append(sample);
            }
            element.append(preview);
        }
        let hue = 0, saturation = 0, brightness = 1;
        function paint() {
            const hex = hsvHex(hue, saturation, brightness);
            input.value = hex;
            input.removeAttribute('aria-invalid');
            element.style.setProperty('--picked', hex);
            element.style.setProperty('--hue', 'hsl(' + hue + ' 100% 50%)');
            field.style.setProperty('--x', (100 * saturation) + '%');
            field.style.setProperty('--y', (100 * (1 - brightness)) + '%');
            preview.style.setProperty('--history-colour', hex);
            slider.value = Math.round(hue);
        }
        function setSelected(value) {
            liveStyle.textContent = '';
            const ctx = document.createElement('canvas').getContext('2d');
            ctx.fillStyle = colourValue(value) || getComputedStyle(rail).color;
            const hex = ctx.fillStyle;
            const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
            brightness = Math.max(r, g, b);
            const delta = brightness - Math.min(r, g, b);
            saturation = brightness ? delta / brightness : 0;
            if (delta) {
                let sector;
                if (brightness === r) sector = (g - b) / delta;
                else if (brightness === g) sector = (b - r) / delta + 2;
                else sector = (r - g) / delta + 4;
                hue = (sector * 60 + 360) % 360;
            }
            paint();
        }
        function move(event) {
            const rect = field.getBoundingClientRect();
            const clamp = value => Math.min(1, Math.max(0, value));
            saturation = clamp((event.clientX - rect.left) / rect.width);
            brightness = 1 - clamp((event.clientY - rect.top) / rect.height);
            paint();
            previewHistory();
        }
        field.onpointerdown = event => {
            if (!event.isPrimary || event.button !== 0) return;
            field.setPointerCapture(event.pointerId);
            move(event);
        };
        field.onpointermove = event => {
            if (field.hasPointerCapture(event.pointerId)) move(event);
        };
        field.onpointerup = event => {
            if (!field.hasPointerCapture(event.pointerId)) return;
            move(event);
            selected = input.value;
            liveStyle.textContent = '';
            choose(selected);
        };
        field.onpointercancel = () => setSelected(selected);
        slider.oninput = () => { hue = slider.valueAsNumber; paint(); previewHistory(); };
        slider.onchange = () => { liveStyle.textContent = ''; selected = input.value; choose(selected); };
        function readHex() {
            const digits = input.value.trim().replace(/^#/, '');
            if (!/^(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(digits)) {
                input.setAttribute('aria-invalid', 'true');
                return false;
            }
            selected = '#' + (digits.length === 3 ? [...digits].map(c => c + c).join('') : digits);
            setSelected(selected);
            choose(input.value);
            return true;
        }
        input.oninput = () => {
            input.removeAttribute('aria-invalid');
            if (/^#?[0-9a-f]{6}$/i.test(input.value.trim())) readHex();
        };
        input.onchange = readHex;
        input.onkeydown = event => {
            if (event.key === 'Enter') { event.preventDefault(); if (readHex()) input.select(); }
        };
        element.querySelector('.copy-hex').onclick = async () => {
            input.select();
            try { await navigator.clipboard.writeText(input.value); } catch { document.execCommand('copy'); }
        };
        element.querySelector('.dismiss').onclick = () => {
            if (activeTarget) openEditor();
            else closeMenu();
        };
        element.setAttribute('aria-label', label);
        setSelected(selected);
        return {element, setSelected, focus: () => input.focus()};
    }
    function opacityForAge(days) {
        return Math.max(0, 1 - days / fadeDays);
    }
    function defaultColour(kind) {
        const value = colours.defaults?.[kind];
        if (colourValue(value)) return value;
        return colourValue(colours.default) ? colours.default : 'Cream';
    }
    const colourOverride = (kind, id) => {
        const value = colours[kind]?.[id];
        return colourValue(value) ? value : '';
    };
    function saveColours(keepMenu = false) {
        localStorage.setItem(colourStorageKey, JSON.stringify(colours));
        render(source, keepMenu);
    }
    const list = document.createElement('nav');
    list.textContent = 'Loading project history…';
    list.id = 'project-history-list';
    button.setAttribute('aria-controls', list.id);
    const header = document.createElement('header');
    const title = document.createElement('span');
    title.textContent = 'Codex History: Projects';
    const refresh = document.createElement('a');
    refresh.textContent = '↻';
    refresh.title = 'Refresh project chat history';
    refresh.setAttribute('aria-label', refresh.title);
    const filterButton = document.createElement('button');
    filterButton.className = 'history-filter-button';
    filterButton.textContent = '≡';
    filterButton.title = 'Filter and sort projects';
    filterButton.setAttribute('aria-label', filterButton.title);
    const settingsButton = document.createElement('button');
    settingsButton.textContent = '⚙';
    settingsButton.title = 'Project history settings';
    settingsButton.setAttribute('aria-label', settingsButton.title);
    settingsButton.setAttribute('aria-controls', 'project-history-settings');
    settingsButton.setAttribute('aria-expanded', 'false');
    const settings = document.createElement('div');
    settings.id = 'project-history-settings';
    settings.className = 'project-history-filters';
    settings.hidden = true;
    const colourTargets = new Map([
        ['project', 'Default folder colour'], ['chat', 'Default chat colour'], ['name', 'Project name colour']
    ]);
    const colourButtons = new Map();
    const editor = document.createElement('dialog');
    editor.id = 'history-settings-colour-editor';
    let activeTarget;
    let activePicker;
    function settingValue(kind) {
        if (kind === 'name') return colourValue(colours.projectName) ? colours.projectName : '';
        return defaultColour(kind);
    }
    function refreshSettings() {
        rail.style.setProperty('--history-project-name-colour', colourValue(settingValue('name')) || '');
        for (const [kind, trigger] of colourButtons) {
            const value = settingValue(kind);
            trigger.title = colourTargets.get(kind) + ' · ' + (value || 'Theme colour');
            trigger.setAttribute('aria-label', trigger.title);
            trigger.setAttribute('aria-expanded', String(kind === activeTarget));
            trigger.style.setProperty('--setting-colour', colourValue(value) || 'currentColor');
        }
    }
    function placePicker(popup) {
        const edge = Math.ceil(rail.getBoundingClientRect().right) + 6;
        const space = innerWidth - edge - 6;
        const beside = space >= 210;
        const width = Math.min(440, beside ? space : innerWidth - 12);
        popup.style.width = width + 'px';
        popup.style.left = (beside ? edge : innerWidth - width - 6) + 'px';
        popup.style.top = (beside ? Math.max(6, (innerHeight - popup.offsetHeight) / 2)
            : Math.max(6, innerHeight - popup.offsetHeight - 6)) + 'px';
    }
    window.addEventListener('resize', () => {
        if (editor.open) placePicker(editor);
        if (menu?.querySelector('.history-picker')) placePicker(menu);
    });
    function openEditor(kind) {
        if (editor.open) editor.close();
        editor.replaceChildren();
        activeTarget = kind;
        activePicker = undefined;
        refreshSettings();
        if (!kind) return;
        function choose(value) {
            if (kind === 'name') {
                if (value) colours.projectName = value;
                else delete colours.projectName;
            } else {
                colours.defaults = { ...colours.defaults, [kind]: value };
            }
            refreshSettings();
            saveColours();
        }
        const selector = kind === 'name' ? '#project-history-rail' : '[data-default-colour="' + kind + '"]';
        const property = kind === 'name' ? '--history-project-name-colour' : '--history-colour';
        activePicker = colourPicker(colourTargets.get(kind), settingValue(kind), choose, kind === 'chat', selector, property);
        editor.append(activePicker.element);
        if (kind === 'name') {
            const reset = document.createElement('button');
            reset.type = 'button';
            reset.textContent = 'Use theme colour';
            reset.onclick = () => {
                choose('');
                activePicker.setSelected('');
            };
            editor.append(reset);
        }
        editor.setAttribute('aria-label', colourTargets.get(kind));
        editor.showModal();
        placePicker(editor);
        activePicker.focus();
    }
    for (const [kind, label] of colourTargets) {
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'history-colour-trigger';
        trigger.textContent = label;
        trigger.setAttribute('aria-controls', editor.id);
        trigger.onclick = () => openEditor(activeTarget === kind ? undefined : kind);
        colourButtons.set(kind, trigger);
        settings.append(trigger);
    }
    document.body.append(editor);
    editor.oncancel = event => { event.preventDefault(); openEditor(); };
    editor.onclick = event => { if (event.target === editor) openEditor(); };
    refreshSettings();
    settingsButton.onclick = () => {
        settings.hidden = !settings.hidden;
        settingsButton.setAttribute('aria-expanded', String(!settings.hidden));
        if (settings.hidden) openEditor();
        else colourButtons.get('project').focus();
    };
    const filters = document.createElement('div');
    filters.className = 'project-history-filters';
    filters.hidden = true;
    const sort = document.createElement('select');
    sort.id = 'project-history-order';
    sort.setAttribute('aria-label', 'Sort by');
    const sortField = document.createElement('div');
    sortField.className = 'history-sort-field';
    sortField.append(sort);
    for (const [value, label] of [['recent', 'Last worked on'], ['alpha', 'Alphabetical'], ['custom', 'Custom (drag projects)']]) {
        sort.add(new Option(label, value));
    }
    sort.value = localStorage.getItem('projectHistorySort') || 'recent';
    const ageLabel = document.createElement('label');
    const older = document.createElement('input');
    older.type = 'checkbox';
    older.checked = localStorage.getItem('projectHistoryOlder') !== 'false';
    ageLabel.append(older, ' Show chats older than 7 days');
    filters.append(sortField, ageLabel);
    let source = [];
    let order;
    try { order = JSON.parse(localStorage.getItem('projectHistoryOrder')); } catch {}
    if (!Array.isArray(order)) order = [];
    let dragging = null;
    filterButton.setAttribute('aria-expanded', 'false');
    filterButton.onclick = () => {
        filters.hidden = !filters.hidden;
        filterButton.setAttribute('aria-expanded', String(!filters.hidden));
    };
    sort.onchange = () => {
        localStorage.setItem('projectHistorySort', sort.value);
        render(source);
    };
    older.onchange = () => {
        localStorage.setItem('projectHistoryOlder', String(older.checked));
        render(source);
    };
    header.append(button, title, filterButton, settingsButton, refresh);
    const usage = document.createElement('footer');
    usage.id = 'project-history-usage';
    usage.setAttribute('aria-label', 'Codex account usage');
    const usageTitle = document.createElement('strong');
    usageTitle.textContent = 'Codex usage';
    const usageDetails = document.createElement('div');
    usageDetails.textContent = 'Loading usage…';
    usage.append(usageTitle, usageDetails);

    function showUsage(windows) {
        usageDetails.replaceChildren();
        if (!windows.length) {
            usageDetails.textContent = 'Usage unavailable';
            return;
        }
        for (const { remaining, minutes, resetsAt } of windows) {
            const row = document.createElement('div');
            let duration;
            if (minutes === 10080) duration = 'Weekly';
            else if (minutes % 1440 === 0) duration = minutes / 1440 + '-day';
            else if (minutes % 60 === 0) duration = minutes / 60 + '-hour';
            else duration = minutes + '-minute';
            const label = document.createElement('span');
            label.textContent = (minutes ? duration + ' · ' : '') + remaining + '% left';
            row.append(label);
            if (resetsAt) {
                const reset = new Date(resetsAt * 1000);
                const time = document.createElement('time');
                time.dateTime = reset.toISOString();
                time.title = reset.toLocaleString();
                time.textContent = 'Resets ' + reset.toLocaleString([], {
                    weekday: 'short', hour: 'numeric', minute: '2-digit'
                });
                row.append(time);
            }
            usageDetails.append(row);
        }
    }
    const divider = document.createElement('div');
    divider.className = 'history-divider';
    divider.tabIndex = 0;
    divider.setAttribute('role', 'separator');
    divider.setAttribute('aria-orientation', 'vertical');
    divider.setAttribute('aria-label', 'Resize project history');
    rail.append(header, filters, settings, list, usage, divider);
    document.body.prepend(rail);

    function setOpen(open) {
        list.hidden = usage.hidden = !open;
        rail.classList.toggle('open', open);
        button.setAttribute('aria-expanded', String(open));
    }
    function resize(width) {
        const maximum = Math.max(80, window.innerWidth - 150);
        const value = Math.round(Math.min(maximum, Math.max(80, width)));
        rail.style.setProperty('--history-width', value + 'px');
        divider.setAttribute('aria-valuenow', String(value));
        localStorage.setItem('projectHistoryWidth', String(value));
    }
    const saved = Number(localStorage.getItem('projectHistoryWidth'));
    if (saved > 0) resize(saved);
    divider.onpointerdown = event => {
        if (event.button !== 0) return;
        event.preventDefault();
        divider.setPointerCapture(event.pointerId);
    };
    divider.onpointermove = event => {
        if (divider.hasPointerCapture(event.pointerId)) resize(event.clientX - rail.getBoundingClientRect().left);
    };
    divider.onkeydown = event => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        resize(rail.offsetWidth + (event.key === 'ArrowLeft' ? -10 : 10));
    };
    setOpen(true);
    button.onclick = () => setOpen(list.hidden);
    const expanded = new Set();
    const collapsed = new Set();
    const selected = new Set();
    const recentActivity = new Map();
    const questionChanges = new Map();
    const resetQuestions = new Set();
    let chatStates = new Map();
    let statusChanges;
    const visibleAges = [];

    function updateAges() {
        const now = Date.now() / 1000;
        for (const { row, age, activityAt } of visibleAges) {
            const elapsed = Math.max(0, now - activityAt);
            const days = Math.floor(elapsed / secondsPerDay);
            age.textContent = '(' + days + 'd)';
            age.title = days === 0 ? 'Active in the last 24 hours'
                : 'Last active ' + days + (days === 1 ? ' day ago' : ' days ago');
            row.style.setProperty('--history-opacity', opacityForAge(days));
        }
    }
    window.setInterval(updateAges, 60000);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) updateAges();
    });
    let menu;
    function closeMenu() {
        menu?.remove();
        menu = undefined;
    }
    document.addEventListener('pointerdown', event => {
        if (!menu?.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (menu) closeMenu();
        else if (activeTarget && settings.contains(event.target)) {
            const trigger = colourButtons.get(activeTarget);
            openEditor();
            trigger.focus();
        } else if (!settings.hidden && settings.contains(event.target)) {
            settingsButton.click();
            settingsButton.focus();
        }
    });
    window.addEventListener('blur', closeMenu);
    function attachRowMenu(row, project, kind, id) {
        row.addEventListener('contextmenu', event => {
            event.preventDefault();
            event.stopPropagation();
            closeMenu();
            if (activeTarget) openEditor();
            const popup = document.createElement('div');
            popup.className = 'history-row-menu';
            const colourKey = kind === 'project' ? project.root : id;
            function openPicker(target, label, defaultLabel) {
                const override = colourOverride(target, colourKey);
                const titleColour = target === 'project-title';
                const fallback = titleColour ? settingValue('name') : defaultColour(target);
                const property = titleColour ? '--history-project-name-colour' : '--history-colour';
                function setOverride(value) {
                    const overrides = { ...colours[target] };
                    if (value) overrides[colourKey] = value;
                    else delete overrides[colourKey];
                    colours[target] = overrides;
                    reset.disabled = !value;
                    if (!value) picker.setSelected(fallback);
                    saveColours(true);
                }
                const selector = '[data-' + target + '-colour-key="' + CSS.escape(colourKey) + '"]';
                const picker = colourPicker(label, override || fallback, setOverride, target === 'chat', selector, property);
                const reset = document.createElement('button');
                reset.type = 'button';
                reset.className = 'history-reset-colour';
                reset.textContent = 'Reset to ' + defaultLabel + ' default';
                reset.disabled = !override;
                reset.onclick = () => setOverride('');
                picker.element.append(reset);
                for (const choice of popup.querySelectorAll('.history-row-colour-option')) choice.remove();
                popup.prepend(picker.element);
                placePicker(popup);
                picker.focus();
            }
            if (kind === 'project') {
                for (const [target, label, defaultLabel] of [
                    ['project', 'Folder colour', 'folder'],
                    ['project-title', 'Project title colour', 'title']
                ]) {
                    const choice = document.createElement('button');
                    choice.type = 'button';
                    choice.className = 'history-row-colour-option';
                    choice.textContent = label;
                    choice.onclick = () => openPicker(target, label, defaultLabel);
                    popup.append(choice);
                }
            }
            if (kind === 'project' && selected.size) {
                const action = document.createElement('a');
                action.textContent = 'Delete ' + selected.size + ' selected ' + (selected.size === 1 ? 'chat…' : 'chats…');
                action.href = project.scheme + '://openai.chatgpt/project-history-delete/selected/' +
                    [...selected].map(encodeURIComponent).join(',');
                action.onclick = () => setTimeout(closeMenu, 0);
                popup.append(action);
            }
            document.body.append(popup);
            menu = popup;
            popup.style.left = Math.max(0, Math.min(event.clientX, innerWidth - popup.offsetWidth)) + 'px';
            popup.style.top = Math.max(0, Math.min(event.clientY, innerHeight - popup.offsetHeight)) + 'px';
            if (kind === 'project') popup.querySelector('.history-row-colour-option').focus();
            else if (colourKey) openPicker('chat', 'Chat colour', 'chat');
        });
    }

    function chatActions(project, chat, disabled) {
        const actions = document.createElement('div');
        actions.className = 'history-row-actions';
        const kind = chat ? 'chat' : 'project';
        const id = encodeURIComponent((chat || project.chats[0]).id);
        const target = chat ? 'chat ' + chat.label : 'all chats in ' + project.name;
        for (const [action, label] of [['delete', 'Delete'], ['archive', 'Archive']]) {
            const link = document.createElement('a');
            link.className = 'history-row-action history-action-' + action;
            link.title = label + ' ' + target;
            link.setAttribute('aria-label', link.title);
            if (disabled) {
                link.setAttribute('role', 'link');
                link.setAttribute('aria-disabled', 'true');
            } else {
                link.href = project.scheme + '://openai.chatgpt/project-history-' + action + '/' + kind + '/' + id;
            }
            actions.append(link);
        }
        return actions;
    }

    function render(input, keepMenu = false) {
        source = input;
        const cutoff = Date.now() / 1000 - fadeSeconds;
        const projects = input.filter(project => project.chats.length).map(project => {
            const chats = project.chats.map(chat => {
                const questions = new Set(resetQuestions.has(chat.id) ? [] : chat.questionIds);
                for (const [id, pending] of questionChanges.get(chat.id) || []) {
                    if (pending) questions.add(id);
                    else questions.delete(id);
                }
                const liveState = chatStates.get(chat.id);
                return { ...chat, state: liveState && questions.size ? 'waiting' : liveState,
                    activityAt: Math.max(chat.activityAt || 0, recentActivity.get(chat.id) || 0) };
            }).sort((a, b) => b.activityAt - a.activityAt);
            return { ...project, chats, visibleChats: older.checked ? chats : chats.filter(chat => chat.activityAt >= cutoff) };
        });
        const key = project => project.root || '';
        const present = new Set(input.map(key));
        order = [...new Set([...order.filter(id => present.has(id)), ...input.map(key)])];
        projects.sort((a, b) => {
            if (sort.value === 'custom') return order.indexOf(key(a)) - order.indexOf(key(b));
            if (sort.value === 'alpha') return a.name.localeCompare(b.name) || key(a).localeCompare(key(b));
            return b.chats[0].activityAt - a.chats[0].activityAt || a.name.localeCompare(b.name);
        });
        if (!keepMenu) closeMenu();
        const available = new Set(projects.flatMap(project => project.visibleChats.filter(chat => !chat.state).map(chat => chat.id)));
        for (const id of selected) if (!available.has(id)) selected.delete(id);
        visibleAges.length = 0;
        list.replaceChildren();
        for (const project of projects) {
            const group = document.createElement('section');
            const heading = document.createElement('button');
            heading.className = 'project-row';
            heading.title = project.root || 'Unknown project';
            const name = document.createElement('span');
            name.className = 'history-project-name';
            name.textContent = project.name;
            if (project.root) {
                name.dataset.projectTitleColourKey = project.root;
                const titleColour = colourOverride('project-title', project.root);
                if (titleColour) name.style.setProperty('--history-project-name-colour', colourValue(titleColour));
            }
            const description = document.createElement('small');
            description.textContent = project.description || '';
            heading.append(name, description);
            const projectOverride = colourOverride('project', project.root);
                group.dataset.projectColourKey = project.root;
                if (!projectOverride) group.dataset.defaultColour = 'project';
                const folderColour = projectOverride || defaultColour('project');
            group.style.setProperty('--history-colour', colourValue(folderColour));
            const rows = document.createElement('div');
            function showRows(open) {
                rows.hidden = !open;
                heading.setAttribute('aria-expanded', String(open));
            }
            showRows(!collapsed.has(project.root));
            heading.onclick = () => {
                if (rows.hidden) collapsed.delete(project.root);
                else collapsed.add(project.root);
                showRows(!collapsed.has(project.root));
            };
            if (project.root) attachRowMenu(heading, project, 'project');
            const projectBar = document.createElement('div');
            projectBar.className = 'history-project-bar';
            projectBar.append(heading);
            if (project.root) {
                const projectChatId = project.chats[0].id;
                projectBar.append(chatActions(project, null,
                    project.chats.some(chat => chat.state)));
                const add = document.createElement('a');
                add.className = 'history-new-chat';
                add.textContent = '+';
                add.title = 'New chat in ' + project.root;
                add.setAttribute('aria-label', add.title);
                add.href = project.scheme + '://openai.chatgpt/project-history-new/' + encodeURIComponent(projectChatId);
                projectBar.append(add);
            }
            if (sort.value === 'custom') {
                heading.draggable = true;
                heading.ondragstart = event => {
                    dragging = key(project);
                    event.dataTransfer.setData('text/plain', dragging);
                    event.dataTransfer.effectAllowed = 'move';
                };
                heading.ondragend = () => { dragging = null; };
                group.ondragover = event => { if (dragging !== null) event.preventDefault(); };
                group.ondrop = event => {
                    event.preventDefault();
                    if (dragging === null || dragging === key(project)) return;
                    const below = event.clientY > heading.getBoundingClientRect().top + heading.offsetHeight / 2;
                    order = order.filter(id => id !== dragging);
                    order.splice(order.indexOf(key(project)) + Number(below), 0, dragging);
                    dragging = null;
                    localStorage.setItem('projectHistoryOrder', JSON.stringify(order));
                    render(source);
                };
            }
            group.append(projectBar, rows);
            const all = expanded.has(project.root);
            if (!project.visibleChats.length) {
                const note = document.createElement('small');
                note.textContent = 'All chats are older than 7 days.';
                rows.append(note);
            }
            for (const chat of all ? project.visibleChats : project.visibleChats.slice(0, 6)) {
                const link = document.createElement('a');
                link.href = project.scheme + '://openai.chatgpt/local/' + encodeURIComponent(chat.id);
                link.textContent = chat.label;
                link.title = [chat.label, chat.cwd].filter(Boolean).join('\n');
                const row = document.createElement('div');
                row.className = 'history-chat-row';
                const state = chat.state;
                if (state) {
                    const status = document.createElement('span');
                    status.className = 'history-chat-status history-chat-' + state;
                    status.title = state === 'waiting' ? 'Waiting for your input or approval' : 'Codex is processing this chat';
                    status.setAttribute('role', 'img');
                    status.setAttribute('aria-label', status.title);
                    if (state === 'waiting') status.textContent = '?';
                    row.append(status);
                } else {
                    const tick = document.createElement('input');
                    tick.type = 'checkbox';
                    tick.checked = selected.has(chat.id);
                    tick.setAttribute('aria-label', 'Select ' + chat.label);
                    tick.onchange = () => {
                        if (tick.checked) selected.add(chat.id);
                        else selected.delete(chat.id);
                    };
                    row.append(tick);
                }
                const chatOverride = colourOverride('chat', chat.id);
                row.dataset.chatColourKey = chat.id;
                if (!chatOverride) row.dataset.defaultColour = 'chat';
                const chatColour = chatOverride || defaultColour('chat');
                row.style.setProperty('--history-colour', colourValue(chatColour));
                attachRowMenu(row, project, 'chat', chat.id);
                const age = document.createElement('small');
                age.className = 'history-chat-age';
                if (chat.activityAt > 0) visibleAges.push({ row, age, activityAt: chat.activityAt });
                else {
                    row.style.setProperty('--history-opacity', '0');
                    age.textContent = '(—)';
                    age.title = 'Last activity unavailable';
                }
                row.append(link, chatActions(project, chat, Boolean(state)), age);
                rows.append(row);
            }
            if (project.visibleChats.length > 6) {
                const more = document.createElement('button');
                more.textContent = all ? 'Show recent chats' : 'See all (' + project.visibleChats.length + ')';
                more.onclick = () => {
                    if (all) expanded.delete(project.root);
                    else expanded.add(project.root);
                    render(source);
                };
                rows.append(more);
            }
            list.append(group);
        }
        if (!projects.length) list.textContent = 'No saved chats.';
        updateAges();
    }
    window.addEventListener('storage', event => {
        if (event.key !== colourStorageKey) return;
        colours = readColours();
        refreshSettings();
        if (activePicker) activePicker.setSelected(settingValue(activeTarget));
        render(source);
    });

    function displayStatus(status) {
        if (status?.type !== 'active') return;
        return status.activeFlags?.some(flag => flag === 'waitingOnUserInput' || flag === 'waitingOnApproval') ?
            'waiting' : 'working';
    }

    window.addEventListener('message', event => {
        const message = event.data;
        if (message?.type === 'local-project-history-question') {
            const changes = questionChanges.get(message.id) || new Map();
            if (message.reset) {
                resetQuestions.add(message.id);
                changes.clear();
            }
            for (const id of message.asked || []) changes.set(id, true);
            for (const id of message.answered || []) changes.set(id, false);
            questionChanges.set(message.id, changes);
            if (source.some(project => project.chats.some(chat => chat.id === message.id))) render(source);
            return;
        }
        if (message?.type === 'local-project-history-status-start') {
            statusChanges = new Map();
            return;
        }
        if (message?.type === 'local-project-history-status') {
            if (statusChanges && message.statuses) {
                chatStates = new Map(message.statuses.map(([id, status]) => [id, displayStatus(status)]));
                // Keep notifications that arrived while the live snapshot was being read.
                for (const [id, state] of statusChanges) {
                    if (state) chatStates.set(id, state);
                    else chatStates.delete(id);
                }
                if (source.length) render(source);
            }
            statusChanges = undefined;
            return;
        }
        if (message?.hostId === 'local' && message.type === 'codex-app-server-fatal-error') {
            statusChanges = undefined;
            chatStates.clear();
            if (source.length) render(source);
            return;
        }
        if (message?.type === 'mcp-notification' && message.hostId === 'local') {
            const id = message.params?.threadId;
            const listed = () => source.some(project => project.chats.some(chat => chat.id === id));
            if (id && ['thread/status/changed', 'thread/closed', 'thread/archived', 'thread/deleted'].includes(message.method)) {
                const state = displayStatus(message.params.status);
                statusChanges?.set(id, state);
                const changed = chatStates.get(id) !== state;
                if (state) chatStates.set(id, state);
                else chatStates.delete(id);
                if (changed && listed()) render(source);
            } else if (id && ['turn/started', 'turn/completed'].includes(message.method)) {
                resetQuestions.add(id);
                questionChanges.delete(id);
                if (message.method === 'turn/completed') {
                    chatStates.delete(id);
                    statusChanges?.set(id, undefined);
                } else if (!chatStates.has(id)) {
                    // A turn can reach this view before its separate status notification.
                    chatStates.set(id, 'working');
                    statusChanges?.set(id, 'working');
                }
                const turn = message.params?.turn;
                const timestamp = Math.max(turn?.startedAt || 0, turn?.completedAt || 0);
                if (listed()) {
                    if (timestamp) recentActivity.set(id, Math.max(timestamp, recentActivity.get(id) || 0));
                    render(source);
                }
            }
            return;
        }
        if (message?.type === 'local-project-history-usage') {
            showUsage(event.data.windows);
            return;
        }
        if (event.data?.type !== 'local-project-history-list') return;
        if (event.data.revealProject) collapsed.delete(event.data.revealProject);
        refresh.href = (event.data.scheme || 'vscode') + '://openai.chatgpt/project-history-refresh';
        if (event.data.error) list.textContent = 'Could not load project history.';
        else render(event.data.projects);
    });
})();
