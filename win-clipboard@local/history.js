// Clipboard history: watches the system clipboard, stores text and image
// entries (newest first), handles pinning and saves everything to disk.

import GLib from 'gi://GLib';
import St from 'gi://St';

const CLIP = St.ClipboardType.CLIPBOARD;

export class ClipboardHistory {
    constructor(settings) {
        this._settings = settings;
        this._clipboard = St.Clipboard.get_default();
        this._listeners = new Set();
        this._destroyed = false;

        this.items = [];          // {id, kind:'text'|'image', text?, file?, mime?, hash, pinned, time}

    }

    destroy() {
        this._destroyed = true;
        this._listeners.clear();
    }

    // ---- listeners ---------------------------------------------------------

    connectChanged(cb) {
        this._listeners.add(cb);
        return cb;
    }

    disconnectChanged(cb) {
        this._listeners.delete(cb);
    }

    _changed() {
        for (const cb of this._listeners) {
            try {
                cb();
            } catch (e) {
                logError(e, 'win-clipboard: listener failed');
            }
        }
    }

    // ---- reading the clipboard ------------------------------------------------

    get(id) {
        return this.items.find(i => i.id === id) ?? null;
    }

}
