# Clipboard Linux — Windows-style Clipboard History for Linux (GNOME)

<p align="center">
  <img src="docs/assets/banner.png" alt="Clipboard Linux — Windows-style clipboard history for GNOME" width="100%">
</p>

<p align="center">
  <b>Press <kbd>Super</kbd> + <kbd>V</kbd> and get the clipboard history you know from Windows — on Linux.</b>
</p>

<p align="center">
  <a href="https://github.com/Khizar-sheikh/clipboard-linux/releases/latest"><img alt="Release" src="https://img.shields.io/badge/release-v1.1.0-0078d4?style=flat-square"></a>
  <img alt="GNOME 45–48" src="https://img.shields.io/badge/GNOME-45%20%E2%80%93%2048-4a86cf?style=flat-square&logo=gnome&logoColor=white">
  <img alt="Wayland and X11" src="https://img.shields.io/badge/Wayland%20%7C%20X11-supported-2ea44f?style=flat-square">
  <img alt="Ubuntu" src="https://img.shields.io/badge/Ubuntu-24.04%2B-E95420?style=flat-square&logo=ubuntu&logoColor=white">
  <a href="LICENSE"><img alt="License GPL-2.0-or-later" src="https://img.shields.io/badge/license-GPL--2.0--or--later-blue?style=flat-square"></a>
</p>

<p align="center">
  <a href="#-install">Install</a> ·
  <a href="#-features">Features</a> ·
  <a href="#%EF%B8%8F-keyboard-shortcuts">Shortcuts</a> ·
  <a href="#-screenshots">Screenshots</a> ·
  <a href="#-faq">FAQ</a>
</p>

<p align="center">
  <img src="docs/assets/demo.gif" alt="Demo: Super+V opens the clipboard history, an item is pasted, an emoji is inserted, and a link is found by search" width="760">
</p>

---

## ✨ Why Clipboard Linux?

Linux copies one thing at a time. Copy something new and the old one is gone.
**Clipboard Linux** remembers everything you copy — text *and* images — and brings it back
with the shortcut Windows users already have in their fingers: **<kbd>Super</kbd> + <kbd>V</kbd>**.

It is a native GNOME Shell extension, so it works on **Wayland and X11**, opens instantly
next to your text cursor, and pastes straight into the app you were using. No background
daemon, no tray icon, no setup.

> **Clipboard Linux** is the **clipboard manager for Linux** that works exactly like the Windows clipboard history (Win+V). If you switched from Windows to Ubuntu, Fedora or any other GNOME-based distro and missed pressing <kbd>Super</kbd>+<kbd>V</kbd> — this extension brings that back.

## 🚀 Features

| | |
|---|---|
| 📋 **Clipboard history** | Text and images, newest first. Copy the same thing twice and it simply moves to the top. |
| ⚡ **One-click paste** | Click an item or press <kbd>Enter</kbd> — it's pasted into the focused app. Terminals automatically get <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>. |
| 📌 **Pin favourites** | Pinned items are kept forever — the automatic cleanup never touches them. |
| 🧹 **Cleans up after itself** | Unpinned items are deleted automatically after **24 hours**, text and images alike. **Clear all** wipes everything (pinned too) after asking you first. |
| 🔎 **Instant search** | Just start typing to filter your history. |
| 😀 **Emoji, Kaomoji & Symbols** | The full Windows 11 panel: emoji with search and *Most recently used*, kaomoji `¯\_(ツ)_/¯` and symbols `€ ± → Ω`. Inserting them never pollutes your history. |
| 🎯 **Opens at your cursor** | Appears next to the text caret (or the mouse pointer) and flips above it near the screen edge. |
| 🌗 **Light & dark** | Follows your system colour scheme with a clean Windows 11 look. |
| 💾 **Survives restarts** | History is kept across reboots (or only pinned items — your choice), still subject to the 24-hour cleanup. |
| 🔒 **Private by design** | Stored locally with owner-only permissions. Passwords from password managers (KeePassXC, …) are never recorded. Nothing leaves your machine. |
| ⌨️ **Keyboard first** | Everything works without a mouse. |

## 📦 Install

> **Requirements:** a GNOME desktop, GNOME Shell **45 – 48** (Ubuntu 24.04+, Fedora 39+, Debian 13+, …).
> Check yours with `gnome-shell --version`.

### Option 1 — `.deb` package (Ubuntu / Debian)

Download `gnome-shell-extension-win-clipboard_1.1.0_all.deb` from the
[**latest release**](https://github.com/Khizar-sheikh/clipboard-linux/releases/latest), then:

```bash
sudo apt install ./gnome-shell-extension-win-clipboard_1.1.0_all.deb
```

**Log out and back in** — it switches itself on at your first login. Press <kbd>Super</kbd>+<kbd>V</kbd>. 🎉

### Option 2 — install script (any GNOME distro, no sudo)

```bash
git clone https://github.com/Khizar-sheikh/clipboard-linux.git
cd clipboard-linux
./install.sh
```

Log out and back in, then press <kbd>Super</kbd>+<kbd>V</kbd>.

### Option 3 — extension zip

```bash
./build-zip.sh
gnome-extensions install --force dist/win-clipboard@local.shell-extension.zip
# log out and back in, then:
gnome-extensions enable win-clipboard@local
```

> **Why log out?** On Wayland, GNOME Shell only discovers newly installed extensions at login.
> You only have to do this once.

## ⌨️ Keyboard shortcuts

| Key | Action |
|---|---|
| <kbd>Super</kbd> + <kbd>V</kbd> | Open / close the panel |
| <kbd>↑</kbd> <kbd>↓</kbd> | Move through items (<kbd>←</kbd> <kbd>→</kbd> in emoji grids) |
| <kbd>Enter</kbd> | Paste the selected item |
| <kbd>Delete</kbd> | Remove the selected item |
| <kbd>Ctrl</kbd> + <kbd>P</kbd> | Pin / unpin the selected item |
| <kbd>Tab</kbd> / <kbd>Shift</kbd> + <kbd>Tab</kbd> | Switch tabs (Emoji · Kaomoji · Symbols · Clipboard) |
| *type anything* | Search |
| <kbd>Esc</kbd> | Clear the search, then close |

## 📸 Screenshots

<p align="center">
  <img src="docs/assets/screenshot-hero.png" alt="Clipboard history opened next to the text cursor in a notes app" width="820">
</p>

<p align="center"><b>Follows your theme — dark and light</b></p>
<p align="center">
  <img src="docs/assets/themes.png" alt="Dark and light themes side by side" width="820">
</p>

<p align="center"><b>Emoji, Kaomoji and Symbols — just like Windows 11</b></p>
<p align="center">
  <img src="docs/assets/tabs.png" alt="Emoji, Kaomoji and Symbols tabs" width="900">
</p>

<p align="center"><b>Type to search your history or find an emoji</b></p>
<p align="center">
  <img src="docs/assets/search.png" alt="Searching clipboard history and emoji" width="820">
</p>

<p align="center"><b>Simple settings</b></p>
<p align="center">
  <img src="docs/assets/screenshot-settings.png" alt="Preferences window" width="560">
</p>

## ⚙️ Settings

Open them with `gnome-extensions prefs win-clipboard@local` or from the **Extensions** app.

| Setting | Default | What it does |
|---|---|---|
| Paste automatically | **On** | Choosing an item pastes it. Off = it's only copied, you paste yourself. |
| Keep history after restart | **On** | Off = only pinned items survive a restart (exact Windows behaviour). |
| History size | **50** | How many unpinned items to remember (5 – 500). Windows keeps 25. |

> **Retention is fixed:** unpinned items are deleted 24 hours after they were last copied, whatever the
> settings above say. Pin anything you want to keep.
| Shortcut | `<Super>v` | Any GNOME accelerator, e.g. `<Ctrl><Alt>v`. |

## 🧠 How it works

```mermaid
flowchart LR
    A[App copies something] -->|clipboard owner changed| B(history.js<br/>records text / image)
    B --> C[(~/.local/share/win-clipboard<br/>history.json + images)]
    K[Super + V] --> D(popup.js<br/>Win+V panel)
    B --> D
    D -->|item chosen| E(extension.js<br/>puts it back on the clipboard)
    E -->|virtual Ctrl+V| F[Focused app pastes it]
```

- **`history.js`** listens to GNOME's clipboard selection, de-duplicates entries, stores images as files and saves everything to `~/.local/share/win-clipboard/` (`chmod 700`). At startup and every 10 minutes it deletes unpinned entries older than 24 hours — from the list, `history.json` and the image folder.
- **`popup.js`** is the panel: tabs, search, cards, grids and keyboard navigation, built with GNOME Shell's own toolkit (St).
- **`extension.js`** registers the shortcut, places the panel at the text cursor, and pastes by sending <kbd>Ctrl</kbd>+<kbd>V</kbd> (or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd> in terminals) through a virtual keyboard.

## ❓ FAQ

<details>
<summary><b>I pressed Super+V and nothing happens.</b></summary>

1. Log out and back in once after installing (Wayland requires it).
2. Check it's running: `gnome-extensions info win-clipboard@local` should say `State: ACTIVE`.
3. If it says *disabled*, run `gnome-extensions enable win-clipboard@local` (or `win-clipboard-enable` if you used the `.deb`).
4. Make sure user extensions are allowed: `gsettings get org.gnome.shell disable-user-extensions` should be `false`.
</details>

<details>
<summary><b>Super+V used to open my notifications.</b></summary>

Stock GNOME also binds <kbd>Super</kbd>+<kbd>V</kbd> to the notification list. Clipboard Linux takes over
<kbd>Super</kbd>+<kbd>V</kbd>; notifications stay on <kbd>Super</kbd>+<kbd>M</kbd>.
</details>

<details>
<summary><b>An app didn't receive the paste.</b></summary>

Auto-paste presses <kbd>Ctrl</kbd>+<kbd>V</kbd> for you (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd> in known terminals).
If an app uses a different paste shortcut, turn off *Paste automatically* — the item is still
copied and you can paste it yourself.
</details>

<details>
<summary><b>Is rich text / formatting kept?</b></summary>

Plain text and images are kept. Formatting (HTML / rich text) is not.
</details>

<details>
<summary><b>How long are items kept?</b></summary>

Unpinned items are deleted automatically **24 hours** after you last copied them (text and images).
The cleanup runs when the extension starts and every 10 minutes while it runs. **Pinned items are
never deleted automatically** — only by unpinning/deleting them or with **Clear all**. Copying or
pasting an item again moves it to the top and restarts its 24 hours.
</details>

<details>
<summary><b>Where is my history stored? How do I wipe it?</b></summary>

In `~/.local/share/win-clipboard/`. Use **Clear all** in the panel — it asks for confirmation, then
deletes **everything, including pinned items** — or run `./uninstall.sh --purge`.
</details>

<details>
<summary><b>Does it work on KDE, XFCE or Ubuntu 22.04?</b></summary>

No — it needs GNOME Shell 45 or newer. KDE Plasma already has a built-in clipboard history
(<kbd>Meta</kbd>+<kbd>V</kbd>).
</details>

## 🗑️ Uninstall

```bash
sudo apt remove gnome-shell-extension-win-clipboard   # if installed from the .deb
./uninstall.sh                                          # if installed with the script
./uninstall.sh --purge                                  # …and delete saved history
```

## 🛠️ Development

```text
clipboard-linux/
├── win-clipboard@local/      the GNOME Shell extension
│   ├── extension.js          shortcut, positioning, auto-paste
│   ├── history.js            clipboard watching, pinning, persistence, 24h cleanup
│   ├── popup.js              the Win+V panel
│   ├── data.js               emoji / kaomoji / symbols
│   ├── prefs.js              settings window (libadwaita)
│   ├── stylesheet.css        Windows 11 look, light + dark
│   └── schemas/              GSettings schema
├── packaging/                .deb metadata, first-login helper, autostart entry
├── install.sh · uninstall.sh
├── build-deb.sh · build-zip.sh
└── docs/assets/              logo, screenshots, demo
```

```bash
./install.sh                        # install your working copy, then log out/in
journalctl -f -o cat /usr/bin/gnome-shell   # watch for errors
./build-deb.sh                      # → dist/*.deb   (VERSION=1.0.1 ./build-deb.sh to bump)
./build-zip.sh                      # → dist/*.zip
```

Tested on **Ubuntu 24.04 (GNOME Shell 46)**. Bug reports and pull requests for other
distributions are very welcome.

## 🤝 Contributing

1. Fork the repo and create a branch.
2. Make your change and test it in a real GNOME session.
3. Open a pull request describing what changed and how you tested it.

## 📄 License

[GPL-2.0-or-later](LICENSE) — like GNOME Shell itself.

<p align="center">
  <img src="docs/assets/logo-128.png" width="64" alt="Clipboard Linux logo"><br>
  <sub>Made for everyone who switched to Linux and kept pressing <kbd>Super</kbd>+<kbd>V</kbd>.</sub>
</p>
