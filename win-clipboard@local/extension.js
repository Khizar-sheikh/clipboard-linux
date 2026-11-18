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
        const anchor = null;
        const popup = new ClipboardPopup(this._history, {
        });
        popup.connect('closed', () => {
            if (this._popup === popup)
                this._popup = null;
        });
        this._popup = popup;
        if (!popup.open(anchor))
            this._popup = null;
    }

}
