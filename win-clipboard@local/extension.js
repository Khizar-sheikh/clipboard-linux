// Windows-style clipboard history (Win+V) for GNOME Shell.

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {ClipboardHistory} from './history.js';
import {ClipboardPopup} from './popup.js';

const PASTE_DELAY_MS = 110;      // let focus return to the app before pressing Ctrl+V
const RESTORE_DELAY_MS = 900;    // after pasting an emoji, put the previous clipboard back

export default class WinClipboardExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._interface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        this._history = new ClipboardHistory(this._settings);
        this._popup = null;
        this._timeouts = new Set();
        this._virtualKeyboard = Clutter.get_default_backend()
            .get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);

        this._freeShortcutConflicts();
        Main.wm.addKeybinding('toggle-shortcut', this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => this.toggle());
    }

    disable() {
        Main.wm.removeKeybinding('toggle-shortcut');
        this._popup?.close();
        this._popup = null;
        for (const id of this._timeouts)
            GLib.source_remove(id);
        this._timeouts = null;
        this._history?.destroy();
        this._history = null;
        this._virtualKeyboard = null;
        this._interface = null;
        this._settings = null;
    }

    /**
     * Stock GNOME also binds Super+V to the notification list (Super+M does the
     * same thing). Two actions on one shortcut fire randomly, so take Super+V.
     */
    _freeShortcutConflicts() {
        try {
            const mine = this._settings.get_strv('toggle-shortcut').map(a => a.toLowerCase());
            const kb = new Gio.Settings({schema_id: 'org.gnome.shell.keybindings'});
            const cur = kb.get_strv('toggle-message-tray');
            const next = cur.filter(a => !mine.includes(a.toLowerCase()));
            if (next.length !== cur.length)
                kb.set_strv('toggle-message-tray', next);
        } catch (e) {
            logError(e, 'win-clipboard: could not free shortcut');
        }
    }

    toggle() {
        if (this._popup?.isOpen) {
            this._popup.close();
            return;
        }
        this.open();
    }

    open() {
        this._targetWindow = global.display.focus_window;
        const anchor = this._getAnchor();
        const dark = this._interface.get_string('color-scheme') === 'prefer-dark';
        const popup = new ClipboardPopup(this._history, {
            dark,
            onPasteItem: item => this._pasteItem(item),
            onInsertText: (text, kind) => this._insertText(text, kind),
        });
        popup.connect('closed', () => {
            if (this._popup === popup)
                this._popup = null;
        });
        this._popup = popup;
        if (!popup.open(anchor))
            this._popup = null;
    }

    /** Position next to the text cursor when the app reports it, else the mouse pointer. */
    _getAnchor() {
        const im = Main.inputMethod;
        const r = im?._currentFocus ? im._cursorRect : null;
        if (r && Number.isFinite(r.x) && Number.isFinite(r.y) && (r.x > 0 || r.y > 0))
            return {x: r.x, y: r.y, w: r.width, h: Math.max(r.height, 1), caret: true};
        const [x, y] = global.get_pointer();
        return {x, y, w: 0, h: 0, caret: false};
    }

    _pasteItem(item) {
        if (!this._history.copyToClipboard(item))
            return;
        if (this._settings.get_boolean('paste-on-select'))
            this._later(PASTE_DELAY_MS, () => this._sendPasteKeys());
    }

    _insertText(text, kind) {
        if (kind === 'emoji')
            this._history.addRecentEmoji(text);
        if (!this._settings.get_boolean('paste-on-select')) {
            // Just leave it on the clipboard (and in history) for a manual paste.
            this._history.copyToClipboard({kind: 'text', text});
            return;
        }
        // Like Windows, inserting an emoji/symbol does not touch clipboard history.
        this._history.copyTransient(text);
        this._later(PASTE_DELAY_MS, () => {
            this._sendPasteKeys();
            this._later(RESTORE_DELAY_MS, () => this._history?.restoreAfterTransient());
        });
    }

    _isTerminal(win) {
        if (!win)
            return false;
        const ids = [win.get_wm_class(), win.get_wm_class_instance(),
            win.get_gtk_application_id(), win.get_sandboxed_app_id()]
            .filter(Boolean).map(s => s.toLowerCase());
        const terminals = this._settings.get_strv('terminal-wm-classes').map(s => s.toLowerCase());
        return ids.some(id => terminals.includes(id));
    }

    _sendPasteKeys() {
        const vk = this._virtualKeyboard;
        if (!vk)
            return;
        // Make sure the app Win+V was opened from has the keyboard again.
        const target = this._targetWindow;
        try {
            if (target && target.get_compositor_private() &&
                global.display.focus_window !== target)
                target.activate(global.get_current_time());
        } catch {}
        // Terminals use Ctrl+Shift+V for paste.
        const keys = [Clutter.KEY_Control_L];
        if (this._isTerminal(this._targetWindow ?? global.display.focus_window))
            keys.push(Clutter.KEY_Shift_L);
        keys.push(Clutter.KEY_v);

        let t = GLib.get_monotonic_time();
        for (const k of keys)
            vk.notify_keyval(t++, k, Clutter.KeyState.PRESSED);
        for (const k of keys.reverse())
            vk.notify_keyval(t++, k, Clutter.KeyState.RELEASED);
    }

    _later(ms, fn) {
        const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
            this._timeouts?.delete(id);
            fn();
            return GLib.SOURCE_REMOVE;
        });
        this._timeouts.add(id);
    }
}
