// The Win+V panel: tabs (Emoji, Kaomoji, Symbols, Clipboard), search box and
// a scrollable list/grid. Fully keyboard and mouse driven.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';

import {EMOJI, KAOMOJI, SYMBOLS} from './data.js';

const TABS = [
    {id: 'emoji', label: '😀', name: 'Emoji'},
    {id: 'kaomoji', label: ';-)', name: 'Kaomoji'},
    {id: 'symbols', label: 'Ω', name: 'Symbols'},
    {id: 'clipboard', icon: 'edit-paste-symbolic', name: 'Clipboard'},
];

const PREVIEW_MAX_CHARS = 260;
const PREVIEW_MAX_LINES = 5;

function textPreview(text) {
    let s = text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
    let cut = false;
    if (s.length > PREVIEW_MAX_CHARS) {
        s = s.slice(0, PREVIEW_MAX_CHARS);
        cut = true;
    }
    let lines = s.split('\n');
    // Drop leading/trailing blank lines so the card shows real content.
    while (lines.length > 1 && lines[0].trim() === '')
        lines.shift();
    while (lines.length > 1 && lines[lines.length - 1].trim() === '')
        lines.pop();
    if (lines.length > PREVIEW_MAX_LINES) {
        lines = lines.slice(0, PREVIEW_MAX_LINES);
        cut = true;
    }
    s = lines.join('\n').replace(/\s+$/, '');
    if (s.trim() === '')
        return null;
    return cut ? `${s}…` : s;
}

function timeAgo(ms) {
    const sec = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (sec < 60)
        return 'Just now';
    const min = Math.round(sec / 60);
    if (min < 60)
        return `${min} min ago`;
    const h = Math.round(min / 60);
    if (h < 24)
        return `${h} h ago`;
    const d = Math.round(h / 24);
    return d === 1 ? 'Yesterday' : `${d} days ago`;
}

export const ClipboardPopup = GObject.registerClass({
    Signals: {'closed': {}},
}, class ClipboardPopup extends St.Widget {
    _init(history, params) {
        super._init({reactive: true, style_class: 'wcb-backdrop'});
        this.add_constraint(new Clutter.BindConstraint({
            source: global.stage,
            coordinate: Clutter.BindCoordinate.ALL,
        }));

        this._history = history;
        this._onPasteItem = params.onPasteItem;
        this._onInsertText = params.onInsertText;
        this._tab = 'clipboard';
        this._entries = [];
        this._rows = [];
        this._sel = -1;
        this._grab = null;
        this._closed = false;
        this._refreshId = 0;

        this._panel = new St.BoxLayout({
            vertical: true,
            reactive: true,
            style_class: `wcb-panel ${params.dark ? 'wcb-dark' : 'wcb-light'}`,
        });
        this.add_child(this._panel);

        // Tab bar
        this._tabBar = new St.BoxLayout({style_class: 'wcb-tabbar'});
        this._tabButtons = {};
        for (const tab of TABS) {
            const btn = new St.Button({
                style_class: 'wcb-tab',
                can_focus: false,
                accessible_name: tab.name,
            });
            btn.set_child(tab.icon
                ? new St.Icon({icon_name: tab.icon, style_class: 'wcb-tab-icon'})
                : new St.Label({text: tab.label, y_align: Clutter.ActorAlign.CENTER}));
            btn.connect('clicked', () => this._setTab(tab.id));
            this._tabButtons[tab.id] = btn;
            this._tabBar.add_child(btn);
        }
        this._panel.add_child(this._tabBar);

        // Search box (typing anywhere goes here)
        this._search = new St.Entry({
            style_class: 'wcb-search',
            hint_text: 'Search',
            can_focus: true,
            x_expand: true,
        });
        this._search.set_primary_icon(new St.Icon({
            icon_name: 'system-search-symbolic',
            style_class: 'wcb-search-icon',
        }));
        this._search.clutter_text.connect('text-changed', () => this._refresh(false));
        this._search.clutter_text.connect('key-press-event', (_a, event) => this._onKeyPress(event));
        this._panel.add_child(this._search);

        // Header: title + "Clear all"
        this._header = new St.BoxLayout({style_class: 'wcb-header'});
        this._title = new St.Label({
            style_class: 'wcb-title',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._clearBtn = new St.Button({
            style_class: 'wcb-clear-btn',
            label: 'Clear all',
            can_focus: false,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._clearBtn.connect('clicked', () => this._showClearConfirm(true));
        this._header.add_child(this._title);
        this._header.add_child(this._clearBtn);
        this._panel.add_child(this._header);

        // "Clear all" confirmation (Enter confirms, Esc cancels)
        this._confirm = new St.BoxLayout({vertical: true, style_class: 'wcb-confirm', visible: false});
        const confirmText = new St.Label({
            style_class: 'wcb-confirm-text',
            text: 'Delete all items, including pinned ones?',
        });
        confirmText.clutter_text.line_wrap = true;
        const confirmButtons = new St.BoxLayout({style_class: 'wcb-confirm-buttons', x_align: Clutter.ActorAlign.END});
        const cancelBtn = new St.Button({style_class: 'wcb-confirm-btn', label: 'Cancel', can_focus: false});
        const deleteBtn = new St.Button({style_class: 'wcb-confirm-btn wcb-danger', label: 'Delete all', can_focus: false});
        cancelBtn.connect('clicked', () => this._showClearConfirm(false));
        deleteBtn.connect('clicked', () => this._confirmClearAll());
        confirmButtons.add_child(cancelBtn);
        confirmButtons.add_child(deleteBtn);
        this._confirm.add_child(confirmText);
        this._confirm.add_child(confirmButtons);
        this._panel.add_child(this._confirm);

        // Scrollable content
        this._content = new St.BoxLayout({vertical: true, style_class: 'wcb-content', x_expand: true});
        this._scroll = new St.ScrollView({
            style_class: 'wcb-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            overlay_scrollbars: true,
            x_expand: true,
            y_expand: true,
            child: this._content,
        });
        this._panel.add_child(this._scroll);

        this._historyCb = this._history.connectChanged(() => {
            if (this._tab === 'clipboard')
                this._refreshLater();
        });

        this.connect('key-press-event', (_a, event) => this._onKeyPress(event));
        this.connect('destroy', () => this._onDestroy());
    }

    // ---- open / close ---------------------------------------------------------

    open(anchor) {
        Main.layoutManager.uiGroup.add_child(this);
        this._setTab('clipboard');

        this._grab = Main.pushModal(this, {actionMode: Shell.ActionMode.POPUP});
        if ((this._grab.get_seat_state() & Clutter.GrabState.KEYBOARD) === 0) {
            Main.popModal(this._grab);
            this._grab = null;
            this._closed = true;
            this.destroy();
            return false;
        }

        this._position(anchor);
        this._search.grab_key_focus();

        // Windows-like slide/fade in
        this._panel.opacity = 0;
        this._panel.translation_y = anchor.above ? -10 : 10;
        this._panel.ease({
            opacity: 255,
            translation_y: 0,
            duration: 140,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
        return true;
    }

    close() {
        if (this._closed)
            return;
        this._closed = true;
        if (this._grab) {
            Main.popModal(this._grab);
            this._grab = null;
        }
        this.emit('closed');
        this.destroy();
    }

    get isOpen() {
        return !this._closed;
    }

    _onDestroy() {
        if (this._historyCb)
            this._history.disconnectChanged(this._historyCb);
        this._historyCb = null;
        if (this._refreshId)
            GLib.source_remove(this._refreshId);
        this._refreshId = 0;
        if (this._grab) {
            Main.popModal(this._grab);
            this._grab = null;
        }
        if (!this._closed) {
            this._closed = true;
            this.emit('closed');
        }
    }

    _position(anchor) {
        const [, natW] = this._panel.get_preferred_width(-1);
        const [, natH] = this._panel.get_preferred_height(natW);
        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        const gap = 6 * scale;
        const margin = 8 * scale;

        const monitors = Main.layoutManager.monitors;
        let mon = monitors.findIndex(m =>
            anchor.x >= m.x && anchor.x < m.x + m.width &&
            anchor.y >= m.y && anchor.y < m.y + m.height);
        if (mon < 0)
            mon = Main.layoutManager.primaryIndex;
        const wa = Main.layoutManager.getWorkAreaForMonitor(mon);

        let x = anchor.caret ? anchor.x : anchor.x - 24 * scale;
        let y = anchor.y + anchor.h + gap;
        anchor.above = false;
        if (y + natH > wa.y + wa.height - margin) {
            const above = anchor.y - natH - gap;
            if (above >= wa.y + margin) {
                y = above;
                anchor.above = true;
            }
        }
        x = Math.max(wa.x + margin, Math.min(x, wa.x + wa.width - natW - margin));
        y = Math.max(wa.y + margin, Math.min(y, wa.y + wa.height - natH - margin));
        this._panel.set_position(Math.round(x), Math.round(y));
    }

    vfunc_button_press_event(event) {
        // Click outside the panel closes it, like Windows.
        if (global.stage.get_event_actor(event) === this) {
            this.close();
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }

    // ---- tabs & content --------------------------------------------------------

    _setTab(id) {
        this._tab = id;
        for (const [tabId, btn] of Object.entries(this._tabButtons))
            btn.checked = tabId === id;
        this._showClearConfirm(false);
        this._title.text = TABS.find(t => t.id === id).name;
        this._refresh(false);
        if (!this._closed)
            this._search.grab_key_focus();
    }

    _query() {
        return this._search.get_text().trim().toLowerCase();
    }

    _refreshLater() {
        if (this._refreshId)
            return;
        this._refreshId = GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this._refreshId = 0;
            if (!this._closed)
                this._refresh(true);
            return GLib.SOURCE_REMOVE;
        });
    }

    _refresh(keepSelection) {
        const prevSel = this._sel;
        this._content.destroy_all_children();
        this._entries = [];
        this._rows = [];
        this._sel = -1;
        this._rowCount = 0;

        switch (this._tab) {
        case 'clipboard':
            this._buildClipboard();
            break;
        case 'emoji':
            this._buildEmoji();
            break;
        case 'kaomoji':
            this._buildGrid(KAOMOJI, 3, 'wcb-kaomoji', null, ch => this._insert(ch, 'kaomoji'));
            break;
        case 'symbols':
            this._buildGrid(SYMBOLS, 8, 'wcb-symbol', null, ch => this._insert(ch, 'symbol'));
            break;
        }

        if (this._entries.length === 0) {
            this._sel = -1;
            return;
        }
        if (keepSelection && prevSel >= 0) {
            this._select(Math.min(prevSel, this._entries.length - 1), true);
        } else {
            this._scroll.vadjustment.value = 0;
            this._select(0, false);
        }
    }

    _addEntry(actor, actions) {
        const idx = this._entries.length;
        const row = this._rowCount;
        (this._rows[row] ??= []).push(idx);
        const col = this._rows[row].length - 1;
        this._entries.push({actor, row, col, ...actions});
        actor.connect('notify::hover', () => {
            if (actor.hover)
                this._select(idx, false);
        });
    }

    _emptyState(title, subtitle) {
        const box = new St.BoxLayout({
            vertical: true,
            style_class: 'wcb-empty',
            x_expand: true,
            y_expand: true,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });
        box.add_child(new St.Icon({icon_name: 'edit-paste-symbolic', style_class: 'wcb-empty-icon'}));
        box.add_child(new St.Label({text: title, style_class: 'wcb-empty-title', x_align: Clutter.ActorAlign.CENTER}));
        if (subtitle) {
            const sub = new St.Label({text: subtitle, style_class: 'wcb-empty-subtitle', x_align: Clutter.ActorAlign.CENTER});
            sub.clutter_text.line_wrap = true;
            sub.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
            sub.clutter_text.line_alignment = Pango.Alignment.CENTER;
            box.add_child(sub);
        }
        this._content.add_child(box);
    }

    // ---- clipboard tab ----------------------------------------------------------

    _buildClipboard() {
        const q = this._query();
        let items = this._history.items;
        if (q)
            items = items.filter(i => i.kind === 'text' && i.text.toLowerCase().includes(q));

        this._clearBtn.reactive = this._history.items.length > 0;
        this._clearBtn.opacity = this._clearBtn.reactive ? 255 : 110;

        if (items.length === 0) {
            if (q)
                this._emptyState('No matches', 'Nothing in your clipboard history matches your search.');
            else
                this._emptyState('You haven\'t copied anything yet', 'Copy text or images and they\'ll show up here for 24 hours. Pin the things you want to keep.');
            return;
        }

        for (const item of items) {
            const card = this._makeCard(item);
            this._content.add_child(card);
            this._addEntry(card, {
                activate: () => this._pasteItem(item),
                remove: () => this._history.remove(item.id),
                pin: () => this._history.togglePin(item.id),
            });
            this._rowCount++;
        }
    }

    _iconButton(iconName, label, callback, extraClass = '') {
        const btn = new St.Button({
            style_class: `wcb-icon-btn ${extraClass}`,
            can_focus: false,
            accessible_name: label,
            child: new St.Icon({icon_name: iconName, style_class: 'wcb-icon'}),
        });
        btn.connect('clicked', () => {
            callback();
            return Clutter.EVENT_STOP;
        });
        return btn;
    }

    _makeCard(item) {
        const card = new St.Button({
            style_class: 'wcb-card',
            can_focus: false,
            x_expand: true,
            x_align: Clutter.ActorAlign.FILL,
        });
        const box = new St.BoxLayout({x_expand: true});
        card.set_child(box);

        const body = new St.BoxLayout({vertical: true, x_expand: true, style_class: 'wcb-card-body'});
        if (item.kind === 'text') {
            const preview = textPreview(item.text);
            const label = new St.Label({
                style_class: preview === null ? 'wcb-card-text wcb-dim' : 'wcb-card-text',
                text: preview ?? '(blank space)',
                x_expand: true,
            });
            label.clutter_text.line_wrap = true;
            label.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
            label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
            body.add_child(label);
        } else {
            body.add_child(new St.Widget({
                style_class: 'wcb-card-image',
                x_expand: true,
                style: `background-image: url("${item.file}");`,
            }));
        }
        const meta = new St.Label({
            style_class: 'wcb-card-meta',
            text: (item.kind === 'image' ? 'Image · ' : '') + timeAgo(item.time),
        });
        body.add_child(meta);
        box.add_child(body);

        const actions = new St.BoxLayout({
            vertical: true,
            style_class: 'wcb-card-actions',
            y_align: Clutter.ActorAlign.START,
        });
        const pin = this._iconButton('view-pin-symbolic', item.pinned ? 'Unpin' : 'Pin',
            () => this._history.togglePin(item.id), item.pinned ? 'wcb-pinned' : 'wcb-pin');
        const del = this._iconButton('edit-delete-symbolic', 'Delete',
            () => this._history.remove(item.id), 'wcb-delete');
        actions.add_child(pin);
        actions.add_child(del);
        box.add_child(actions);

        card.connect('clicked', () => this._pasteItem(item));
        return card;
    }

    _showClearConfirm(show) {
        show = show && this._tab === 'clipboard' && this._history.items.length > 0;
        this._confirm.visible = show;
        this._clearBtn.visible = !show && this._tab === 'clipboard';
    }

    _confirmClearAll() {
        this._showClearConfirm(false);
        this._history.clearAll();
    }

    _pasteItem(item) {
        this.close();
        this._onPasteItem(item);
    }

    // ---- emoji / kaomoji / symbols tabs -------------------------------------

    _buildEmoji() {
        const q = this._query();
        const sections = [];
        if (!q && this._history.recentEmoji.length > 0) {
            sections.push({
                title: 'Most recently used',
                items: this._history.recentEmoji.map(c => ({char: c, name: ''})),
            });
        }
        sections.push(...EMOJI);
        const filter = q ? e => e.name.includes(q) || e.char === q : null;
        this._buildGrid(sections, 8, 'wcb-emoji', filter, ch => this._insert(ch, 'emoji'));
    }

    _buildGrid(sections, cols, styleClass, filter, onActivate) {
        const q = this._query();
        const matches = filter ?? (q ? s => s.toLowerCase().includes(q) : null);
        let any = false;

        for (const section of sections) {
            let items = section.items;
            if (matches)
                items = items.filter(matches);
            if (items.length === 0)
                continue;
            any = true;

            this._content.add_child(new St.Label({text: section.title, style_class: 'wcb-section-title'}));
            for (let i = 0; i < items.length; i += cols) {
                const rowBox = new St.BoxLayout({style_class: 'wcb-grid-row'});
                for (const it of items.slice(i, i + cols)) {
                    const ch = typeof it === 'string' ? it : it.char;
                    const btn = new St.Button({
                        style_class: styleClass,
                        label: ch,
                        can_focus: false,
                        accessible_name: typeof it === 'string' ? ch : it.name,
                    });
                    btn.connect('clicked', () => onActivate(ch));
                    rowBox.add_child(btn);
                    this._addEntry(btn, {activate: () => onActivate(ch)});
                }
                this._content.add_child(rowBox);
                this._rowCount++;
            }
        }
        if (!any)
            this._emptyState('No results', 'Try a different search.');
    }

    _insert(text, kind) {
        this.close();
        this._onInsertText(text, kind);
    }

    // ---- selection & keyboard ---------------------------------------------------

    _select(idx, scroll) {
        const old = this._entries[this._sel];
        if (old)
            old.actor.remove_style_pseudo_class('selected');
        this._sel = idx;
        const cur = this._entries[idx];
        if (!cur)
            return;
        cur.actor.add_style_pseudo_class('selected');
        if (scroll)
            ensureActorVisibleInScrollView(this._scroll, cur.actor);
    }

    _moveRows(delta) {
        const cur = this._entries[this._sel];
        if (!cur)
            return;
        const lastRow = this._rows.length - 1;
        const r = Math.max(0, Math.min(lastRow, cur.row + delta));
        const row = this._rows[r];
        this._select(row[Math.min(cur.col, row.length - 1)], true);
    }

    _moveLinear(delta) {
        if (this._entries.length === 0)
            return;
        const i = Math.max(0, Math.min(this._entries.length - 1, this._sel + delta));
        this._select(i, true);
    }

    _cycleTab(delta) {
        const i = TABS.findIndex(t => t.id === this._tab);
        this._setTab(TABS[(i + delta + TABS.length) % TABS.length].id);
    }

    _onKeyPress(event) {
        const sym = event.get_key_symbol();
        const state = event.get_state();
        const ctrl = (state & Clutter.ModifierType.CONTROL_MASK) !== 0;
        const shift = (state & Clutter.ModifierType.SHIFT_MASK) !== 0;
        const sup = (state & (Clutter.ModifierType.SUPER_MASK | Clutter.ModifierType.MOD4_MASK)) !== 0;
        const cur = this._entries[this._sel];
        const grid = this._tab !== 'clipboard';

        // Win+V again closes the panel (toggle)
        if (sup && (sym === Clutter.KEY_v || sym === Clutter.KEY_V)) {
            this.close();
            return Clutter.EVENT_STOP;
        }

        // While "Clear all" asks for confirmation: Enter deletes, Esc cancels.
        if (this._confirm.visible) {
            if (sym === Clutter.KEY_Escape) {
                this._showClearConfirm(false);
                return Clutter.EVENT_STOP;
            }
            if (sym === Clutter.KEY_Return || sym === Clutter.KEY_KP_Enter || sym === Clutter.KEY_ISO_Enter) {
                this._confirmClearAll();
                return Clutter.EVENT_STOP;
            }
        }

        switch (sym) {
        case Clutter.KEY_Escape:
            if (this._search.get_text() !== '')
                this._search.set_text('');
            else
                this.close();
            return Clutter.EVENT_STOP;
        case Clutter.KEY_Up:
        case Clutter.KEY_KP_Up:
            this._moveRows(-1);
            return Clutter.EVENT_STOP;
        case Clutter.KEY_Down:
        case Clutter.KEY_KP_Down:
            this._moveRows(1);
            return Clutter.EVENT_STOP;
        case Clutter.KEY_Page_Up:
            this._moveRows(-4);
            return Clutter.EVENT_STOP;
        case Clutter.KEY_Page_Down:
            this._moveRows(4);
            return Clutter.EVENT_STOP;
        case Clutter.KEY_Left:
        case Clutter.KEY_Right:
            if (grid) {
                this._moveLinear(sym === Clutter.KEY_Left ? -1 : 1);
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        case Clutter.KEY_Home:
        case Clutter.KEY_End:
            if (this._search.get_text() === '' && this._entries.length) {
                this._select(sym === Clutter.KEY_Home ? 0 : this._entries.length - 1, true);
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        case Clutter.KEY_Return:
        case Clutter.KEY_KP_Enter:
        case Clutter.KEY_ISO_Enter:
            cur?.activate();
            return Clutter.EVENT_STOP;
        case Clutter.KEY_Delete:
        case Clutter.KEY_KP_Delete:
            if (cur?.remove && (shift || this._search.get_text() === '')) {
                cur.remove();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        case Clutter.KEY_Tab:
        case Clutter.KEY_ISO_Left_Tab:
            this._cycleTab(sym === Clutter.KEY_ISO_Left_Tab || shift ? -1 : 1);
            return Clutter.EVENT_STOP;
        }

        if (ctrl && (sym === Clutter.KEY_p || sym === Clutter.KEY_P) && cur?.pin) {
            cur.pin();
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }
});
