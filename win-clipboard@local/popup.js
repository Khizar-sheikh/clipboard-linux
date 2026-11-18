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
        this._panel.add_child(this._search);

        // Header: title + "Clear all"
        this._header = new St.BoxLayout({style_class: 'wcb-header'});
        this._title = new St.Label({
            style_class: 'wcb-title',
            text: 'Clipboard',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._header.add_child(this._title);
        this._panel.add_child(this._header);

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

        this._position(anchor);
        this._search.grab_key_focus();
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

    _query() {
        return this._search.get_text().trim().toLowerCase();
    }

});
