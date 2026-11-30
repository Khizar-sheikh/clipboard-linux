# Changelog

All notable changes to Clipboard Linux are documented here.
This project follows [Semantic Versioning](https://semver.org/).

## [1.1.0] — 2026-12-01

### Added
- **Automatic cleanup:** unpinned clipboard items (text and images) are deleted 24 hours after they were last copied. The cleanup runs when the extension starts and every 10 minutes while it runs, and removes expired items from the panel, `history.json` and the saved image files.

### Changed
- **Pinned items are kept permanently** — the automatic cleanup never removes them.
- **Clear all** now deletes every item, **including pinned ones**, after a confirmation (*Delete all items, including pinned ones?*). <kbd>Enter</kbd> confirms, <kbd>Esc</kbd> cancels. The button is enabled whenever the history isn't empty.
- The empty-state hint now mentions the 24-hour retention.

## [1.0.0] — 2026-11-29

First public release.

### Added
- **Clipboard history** opened with <kbd>Super</kbd>+<kbd>V</kbd>: text and images, newest first, duplicates moved to the top.
- **One-click paste** into the focused app; terminals automatically get <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>.
- **Pin**, **delete** and **Clear all** (pinned items are kept), with keyboard shortcuts (<kbd>Ctrl</kbd>+<kbd>P</kbd>, <kbd>Delete</kbd>).
- **Search** by typing.
- **Emoji, Kaomoji and Symbols** tabs with emoji search and *Most recently used*. Inserting them doesn't touch clipboard history.
- Panel opens **at the text caret** (or the mouse pointer) and flips above it near screen edges.
- **Light and dark** themes that follow the system colour scheme.
- **Persistent history** stored privately in `~/.local/share/win-clipboard/`; secrets from password managers are never recorded.
- **Preferences**: auto-paste, keep history after restart, history size, shortcut.
- **Installers**: `install.sh` / `uninstall.sh`, a `.deb` package that enables itself at first login, and an extension zip.

### Fixed
- Super+V conflicting with GNOME's notification list shortcut.
- Paste going to the wrong window when focus moved while the panel was open.
- Emoji grid being clipped by the scrollbar.
- Theme focus ring on the search box.
- Empty-state hint being cut off instead of wrapping.
- Shortcut row title not showing in preferences.

[1.1.0]: https://github.com/Khizar-sheikh/clipboard-linux/releases/tag/v1.1.0
[1.0.0]: https://github.com/Khizar-sheikh/clipboard-linux/releases/tag/v1.0.0
