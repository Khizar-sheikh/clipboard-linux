# Windows Clipboard (Win+V) for Linux

Clipboard history that works like Windows 10/11: press **Super+V** (the Windows key + V)
and a panel opens next to your text cursor with everything you've copied. Click an item
(or press Enter) and it's pasted straight into the app you were using.

It's a GNOME Shell extension, so it works on **Wayland and X11**, on Ubuntu 24.04+,
Fedora 39+, Debian 13+ and any distro with GNOME Shell 45–48.

## Install

### .deb package (Ubuntu / Debian)

```bash
./build-deb.sh
sudo apt install ./dist/gnome-shell-extension-win-clipboard_1.0.0_all.deb
```

Log out and back in: it switches itself on at your first login. Press **Super+V**.

### Install script (any GNOME distro, no sudo)

```bash
./install.sh
```

Then log out and back in once and press **Super+V**.

## Features

- Text **and images**, newest first
- Click or Enter pastes into the focused app (terminals get Ctrl+Shift+V)
- Pin items, delete items, **Clear all** keeps pinned ones
- Opens next to the text cursor
- Emoji, Kaomoji and Symbols tabs with search
- Light and dark theme, follows your system
- History survives restarts; password-manager secrets are never saved

## Keyboard

| Key | Action |
|---|---|
| Super+V | open / close |
| ↑ ↓ | move |
| Enter | paste |
| Delete | remove |
| Ctrl+P | pin / unpin |
| Tab | switch tabs |
| Esc | close |

## Uninstall

```bash
./uninstall.sh          # keeps your saved history
./uninstall.sh --purge  # also deletes it
```
