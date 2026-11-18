// The Win+V panel: tabs (Emoji, Kaomoji, Symbols, Clipboard), search box and
// a scrollable list/grid. Fully keyboard and mouse driven.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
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
            style_class: 'wcb-panel wcb-dark',
        });
        this.add_child(this._panel);

        this.connect('destroy', () => this._onDestroy());
    }

    // ---- open / close ---------------------------------------------------------

    open(anchor) {
        Main.layoutManager.uiGroup.add_child(this);

        this._grab = Main.pushModal(this, {actionMode: Shell.ActionMode.POPUP});
        if ((this._grab.get_seat_state() & Clutter.GrabState.KEYBOARD) === 0) {
            Main.popModal(this._grab);
            this._grab = null;
            this._closed = true;
            this.destroy();
            return false;
        }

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

    vfunc_button_press_event(event) {
        // Click outside the panel closes it, like Windows.
        if (global.stage.get_event_actor(event) === this) {
            this.close();
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }

    // ---- tabs & content --------------------------------------------------------

});
