// Windows-style clipboard history (Win+V) for GNOME Shell.

import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class WinClipboardExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        Main.wm.addKeybinding('toggle-shortcut', this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => this.toggle());
    }

    disable() {
        Main.wm.removeKeybinding('toggle-shortcut');
        this._settings = null;
    }

    toggle() {
        log('win-clipboard: Super+V pressed');
    }
}
