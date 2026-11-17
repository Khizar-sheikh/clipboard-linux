// Windows-style clipboard history (Win+V) for GNOME Shell.

import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {ClipboardHistory} from './history.js';

export default class WinClipboardExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._history = new ClipboardHistory(this._settings);
        Main.wm.addKeybinding('toggle-shortcut', this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => this.toggle());
    }

    disable() {
        Main.wm.removeKeybinding('toggle-shortcut');
        this._history?.destroy();
        this._history = null;
        this._settings = null;
    }

    toggle() {
        log(`win-clipboard: ${this._history.items.length} items in history`);
    }
}
