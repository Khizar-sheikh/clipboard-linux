import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class WinClipboardPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();
        const group = new Adw.PreferencesGroup({title: 'Clipboard history'});
        page.add(group);

        const pasteRow = new Adw.SwitchRow({
            title: 'Paste automatically',
            subtitle: 'Choosing an item pastes it into the app you were using',
        });
        settings.bind('paste-on-select', pasteRow, 'active', 0);
        group.add(pasteRow);

        const keepRow = new Adw.SwitchRow({
            title: 'Keep history after restart',
            subtitle: 'When off, only pinned items are kept (Windows behaviour)',
        });
        settings.bind('keep-history', keepRow, 'active', 0);
        group.add(keepRow);

        const sizeRow = new Adw.SpinRow({
            title: 'History size',
            subtitle: 'Number of unpinned items to remember',
            adjustment: new Gtk.Adjustment({lower: 5, upper: 500, step_increment: 5, page_increment: 25}),
        });
        settings.bind('history-size', sizeRow, 'value', 0);
        group.add(sizeRow);

        const shortcutRow = new Adw.EntryRow({
            title: 'Shortcut (e.g. <Super>v)',
            use_markup: false,
            show_apply_button: true,
        });
        shortcutRow.text = settings.get_strv('toggle-shortcut')[0] ?? '';
        shortcutRow.connect('apply', () => {
            const accel = shortcutRow.text.trim();
            const [ok] = Gtk.accelerator_parse(accel);
            if (ok)
                settings.set_strv('toggle-shortcut', [accel]);
            else
                shortcutRow.text = settings.get_strv('toggle-shortcut')[0] ?? '';
        });
        group.add(shortcutRow);

        const help = new Adw.PreferencesGroup({
            title: 'Keyboard',
            description: 'Super+V open/close · ↑/↓ move · Enter paste · Delete remove · Ctrl+P pin · Tab switch tabs · Esc close',
        });
        page.add(help);

        window.add(page);
    }
}
