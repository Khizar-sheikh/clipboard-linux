// Windows-style clipboard history (Win+V) for GNOME Shell.

import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {ClipboardHistory} from './history.js';
import {ClipboardPopup} from './popup.js';

export default class WinClipboardExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._history = new ClipboardHistory(this._settings);
        this._popup = null;

        Main.wm.addKeybinding('toggle-shortcut', this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => this.toggle());
    }

    disable() {
        Main.wm.removeKeybinding('toggle-shortcut');
        this._popup?.close();
        this._popup = null;
        this._history?.destroy();
        this._history = null;
        this._settings = null;
    }

    toggle() {
        if (this._popup?.isOpen) {
            this._popup.close();
            return;
        }
        this.open();
    }

    open() {
        const anchor = this._getAnchor();
        const popup = new ClipboardPopup(this._history, {
            onPasteItem: item => this._pasteItem(item),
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
    }

}
