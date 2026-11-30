// Clipboard history: watches the system clipboard, stores text and image
// entries (newest first), handles pinning and saves everything to disk.

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import St from 'gi://St';

const CLIP = St.ClipboardType.CLIPBOARD;

const IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', 'image/tiff'];
const IMAGE_EXT = {
    'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
    'image/gif': 'gif', 'image/bmp': 'bmp', 'image/tiff': 'tiff',
};
// Password managers (KeePassXC, etc.) mark secrets with this type; never record them.
const SECRET_MIMES = ['x-kde-passwordManagerHint'];

const MAX_TEXT_LENGTH = 4 * 1024 * 1024;   // same limit as Windows (4 MB)
const MAX_IMAGE_BYTES = 32 * 1024 * 1024;
const MAX_RECENT_EMOJI = 18;
const SAVE_DELAY_MS = 400;
// Unpinned entries are deleted automatically once they are older than this.
// Pinned entries are never removed by the automatic cleanup.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_SECONDS = 10 * 60;

const decoder = new TextDecoder();
const encoder = new TextEncoder();

function isText(mime) {
    return mime === 'UTF8_STRING' || mime === 'STRING' || mime === 'TEXT' ||
        mime === 'text/plain' || mime.startsWith('text/plain;');
}

export class ClipboardHistory {
    constructor(settings) {
        this._settings = settings;
        this._clipboard = St.Clipboard.get_default();
        this._listeners = new Set();
        this._suppressText = null;
        this._destroyed = false;
        this._readId = 0;
        this._saveId = 0;
        this._cleanupId = 0;

        this.items = [];          // {id, kind:'text'|'image', text?, file?, mime?, hash, pinned, time}
        this.recentEmoji = [];

        this._dir = GLib.build_filenamev([GLib.get_user_data_dir(), 'win-clipboard']);
        this._imageDir = GLib.build_filenamev([this._dir, 'images']);
        this._dataFile = GLib.build_filenamev([this._dir, 'history.json']);
        GLib.mkdir_with_parents(this._imageDir, 0o700);
        GLib.chmod(this._dir, 0o700);

        this._load();

        // Remove expired entries now, then keep checking while running.
        this.removeExpired();
        this._cleanupId = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, CLEANUP_INTERVAL_SECONDS, () => {
            this.removeExpired();
            return GLib.SOURCE_CONTINUE;
        });

        this._settingsIds = [
            settings.connect('changed::history-size', () => {
                this._trim();
                this._changed();
            }),
            settings.connect('changed::keep-history', () => this._changed()),
        ];

        this._selection = global.display.get_selection();
        this._ownerChangedId = this._selection.connect('owner-changed', (sel, type) => {
            if (type !== Meta.SelectionType.SELECTION_CLIPBOARD)
                return;
            // Small debounce: some apps set the clipboard several times in a row.
            if (this._readId)
                GLib.source_remove(this._readId);
            this._readId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 60, () => {
                this._readId = 0;
                this._readClipboard();
                return GLib.SOURCE_REMOVE;
            });
        });
    }

    destroy() {
        this._destroyed = true;
        if (this._ownerChangedId)
            this._selection.disconnect(this._ownerChangedId);
        this._ownerChangedId = 0;
        this._settingsIds.forEach(id => this._settings.disconnect(id));
        this._settingsIds = [];
        if (this._readId)
            GLib.source_remove(this._readId);
        this._readId = 0;
        if (this._cleanupId)
            GLib.source_remove(this._cleanupId);
        this._cleanupId = 0;
        if (this._saveId) {
            GLib.source_remove(this._saveId);
            this._saveId = 0;
            this._saveNow(true);
        }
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
        this._scheduleSave();
        for (const cb of this._listeners) {
            try {
                cb();
            } catch (e) {
                logError(e, 'win-clipboard: listener failed');
            }
        }
    }

    // ---- reading the clipboard ------------------------------------------------

    _readClipboard() {
        if (this._destroyed)
            return;
        const mimes = this._clipboard.get_mimetypes(CLIP) ?? [];
        if (mimes.length === 0)
            return;
        if (mimes.some(m => SECRET_MIMES.includes(m)))
            return;

        if (mimes.some(isText)) {
            this._clipboard.get_text(CLIP, (_cb, text) => {
                if (!this._destroyed && text)
                    this._addText(text);
            });
            return;
        }

        const imageMime = IMAGE_MIMES.find(m => mimes.includes(m));
        if (imageMime) {
            this._clipboard.get_content(CLIP, imageMime, (_cb, bytes) => {
                if (!this._destroyed && bytes && bytes.get_size() > 0)
                    this._addImage(bytes, imageMime);
            });
        }
    }

    _addText(text) {
        if (this._suppressText !== null && text === this._suppressText)
            return;
        if (text.length > MAX_TEXT_LENGTH)
            return;
        const hash = GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, text, -1);
        this._add({kind: 'text', text, hash});
    }

    _addImage(bytes, mime) {
        if (bytes.get_size() > MAX_IMAGE_BYTES)
            return;
        const hash = GLib.compute_checksum_for_bytes(GLib.ChecksumType.SHA256, bytes);
        if (this._moveToTop('image', hash))
            return;

        const path = GLib.build_filenamev([this._imageDir, `${hash}.${IMAGE_EXT[mime] ?? 'img'}`]);
        const file = Gio.File.new_for_path(path);
        file.replace_contents_bytes_async(bytes, null, false,
            Gio.FileCreateFlags.PRIVATE | Gio.FileCreateFlags.REPLACE_DESTINATION, null,
            (f, res) => {
                try {
                    f.replace_contents_finish(res);
                } catch (e) {
                    logError(e, 'win-clipboard: could not save image');
                    return;
                }
                if (!this._destroyed)
                    this._add({kind: 'image', file: path, mime, hash});
            });
    }

    _moveToTop(kind, hash) {
        const idx = this.items.findIndex(i => i.kind === kind && i.hash === hash);
        if (idx < 0)
            return false;
        const [item] = this.items.splice(idx, 1);
        item.time = Date.now();
        this.items.unshift(item);
        this._changed();
        return true;
    }

    _add(entry) {
        if (this._moveToTop(entry.kind, entry.hash))
            return;
        entry.id = GLib.uuid_string_random();
        entry.pinned = false;
        entry.time = Date.now();
        this.items.unshift(entry);
        this._trim();
        this._changed();
    }

    _trim() {
        const max = Math.max(1, this._settings.get_int('history-size'));
        let unpinned = 0;
        const keep = [];
        for (const item of this.items) {
            if (item.pinned || ++unpinned <= max)
                keep.push(item);
            else
                this._deleteFiles(item);
        }
        this.items = keep;
    }

    /**
     * Deletes unpinned entries copied more than 24 hours ago, text and images
     * alike, from memory and from disk. Pinned entries are always kept.
     * Returns the number of entries removed.
     */
    removeExpired() {
        const cutoff = Date.now() - MAX_AGE_MS;
        const expired = this.items.filter(i => !i.pinned && !(i.time > cutoff));
        if (expired.length === 0)
            return 0;
        this.items = this.items.filter(i => !expired.includes(i));
        expired.forEach(i => this._deleteFiles(i));
        this._changed();
        return expired.length;
    }

    _deleteFiles(item) {
        if (item.kind !== 'image' || !item.file)
            return;
        if (this.items.some(i => i !== item && i.file === item.file))
            return;
        try {
            Gio.File.new_for_path(item.file).delete(null);
        } catch {}
    }

    // ---- actions used by the popup ------------------------------------------

    get(id) {
        return this.items.find(i => i.id === id) ?? null;
    }

    remove(id) {
        const idx = this.items.findIndex(i => i.id === id);
        if (idx < 0)
            return;
        const [item] = this.items.splice(idx, 1);
        this._deleteFiles(item);
        this._changed();
    }

    togglePin(id) {
        const item = this.get(id);
        if (!item)
            return;
        item.pinned = !item.pinned;
        this._changed();
    }

    /** Like Windows "Clear all": removes everything except pinned items. */
    clearUnpinned() {
        const removed = this.items.filter(i => !i.pinned);
        this.items = this.items.filter(i => i.pinned);
        removed.forEach(i => this._deleteFiles(i));
        this._changed();
    }

    /** Puts a history entry back on the clipboard. Returns true on success. */
    copyToClipboard(item) {
        if (item.kind === 'text') {
            this._clipboard.set_text(CLIP, item.text);
            return true;
        }
        try {
            const [, contents] = GLib.file_get_contents(item.file);
            this._clipboard.set_content(CLIP, item.mime, new GLib.Bytes(contents));
            return true;
        } catch (e) {
            logError(e, 'win-clipboard: could not read image');
            return false;
        }
    }

    /**
     * Puts text (an emoji, symbol...) on the clipboard without recording it in
     * the history. Call restoreAfterTransient() after it has been pasted.
     */
    copyTransient(text) {
        this._suppressText = text;
        this._clipboard.set_text(CLIP, text);
    }

    restoreAfterTransient() {
        const top = this.items[0];
        if (top)
            this.copyToClipboard(top);
        // Let the owner-changed for the restore pass before recording again.
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
            this._suppressText = null;
            return GLib.SOURCE_REMOVE;
        });
    }

    addRecentEmoji(ch) {
        this.recentEmoji = [ch, ...this.recentEmoji.filter(e => e !== ch)].slice(0, MAX_RECENT_EMOJI);
        this._scheduleSave();
    }

    // ---- persistence ----------------------------------------------------------

    _load() {
        let data = null;
        try {
            const [ok, contents] = GLib.file_get_contents(this._dataFile);
            if (ok)
                data = JSON.parse(decoder.decode(contents));
        } catch {}

        if (data && Array.isArray(data.items)) {
            const keepAll = this._settings.get_boolean('keep-history');
            this.items = data.items.filter(i => {
                if (!i || !i.id || !i.hash || (i.kind !== 'text' && i.kind !== 'image'))
                    return false;
                if (!keepAll && !i.pinned)
                    return false;
                if (i.kind === 'text')
                    return typeof i.text === 'string';
                return typeof i.file === 'string' && GLib.file_test(i.file, GLib.FileTest.EXISTS);
            });
            if (Array.isArray(data.recentEmoji))
                this.recentEmoji = data.recentEmoji.filter(e => typeof e === 'string').slice(0, MAX_RECENT_EMOJI);
        }
        this._trim();
        this._removeOrphanImages();
    }

    _removeOrphanImages() {
        const used = new Set(this.items.filter(i => i.kind === 'image').map(i => i.file));
        try {
            const dir = Gio.File.new_for_path(this._imageDir);
            const en = dir.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null);
            let info;
            while ((info = en.next_file(null)) !== null) {
                const child = dir.get_child(info.get_name());
                if (!used.has(child.get_path()))
                    child.delete(null);
            }
            en.close(null);
        } catch {}
    }

    _scheduleSave() {
        if (this._saveId)
            return;
        this._saveId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, SAVE_DELAY_MS, () => {
            this._saveId = 0;
            this._saveNow(false);
            return GLib.SOURCE_REMOVE;
        });
    }

    _saveNow(sync) {
        // Like Windows, pinned items always survive a restart. Everything else
        // is kept only when "keep-history" is on (default).
        const keepAll = this._settings.get_boolean('keep-history');
        const items = keepAll ? this.items : this.items.filter(i => i.pinned);
        const json = JSON.stringify({version: 1, items, recentEmoji: this.recentEmoji});
        const bytes = new GLib.Bytes(encoder.encode(json));
        const file = Gio.File.new_for_path(this._dataFile);
        const flags = Gio.FileCreateFlags.PRIVATE | Gio.FileCreateFlags.REPLACE_DESTINATION;
        try {
            if (sync) {
                file.replace_contents(bytes.toArray(), null, false, flags, null);
            } else {
                file.replace_contents_bytes_async(bytes, null, false, flags, null, (f, res) => {
                    try {
                        f.replace_contents_finish(res);
                    } catch (e) {
                        logError(e, 'win-clipboard: could not save history');
                    }
                });
            }
        } catch (e) {
            logError(e, 'win-clipboard: could not save history');
        }
    }
}
