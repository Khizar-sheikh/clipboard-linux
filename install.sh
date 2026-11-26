#!/usr/bin/env bash
# Installer for "Windows Clipboard (Win+V)" — a GNOME Shell extension.
# Works on Ubuntu 23.10+/24.04+, Fedora 39+, Debian 13+, and any distro with GNOME Shell 45–48.
# Usage:  ./install.sh            (no sudo needed — installs for the current user only)
set -euo pipefail

UUID="win-clipboard@local"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$HERE/$UUID"
DEST="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$UUID"

green() { printf '\e[32m%s\e[0m\n' "$*"; }
yellow() { printf '\e[33m%s\e[0m\n' "$*"; }
red() { printf '\e[31m%s\e[0m\n' "$*" >&2; }

if [ "$(id -u)" -eq 0 ]; then
    red "Don't run this with sudo. Run it as your normal user:  ./install.sh"
    exit 1
fi

if ! command -v gnome-shell >/dev/null 2>&1; then
    red "GNOME Shell was not found. This clipboard is a GNOME extension."
    case "${XDG_CURRENT_DESKTOP:-}" in
        *KDE*) yellow "You are on KDE Plasma: it already has clipboard history built in (Meta+V)." ;;
    esac
    exit 1
fi

VER="$(gnome-shell --version | grep -oE '[0-9]+' | head -1)"
if [ "$VER" -lt 45 ]; then
    red "GNOME Shell $VER is too old (needs 45 or newer, e.g. Ubuntu 24.04)."
    exit 1
fi
if [ "$VER" -gt 48 ]; then
    yellow "GNOME Shell $VER is newer than tested (45–48); trying anyway."
fi
[ -f "$SRC/metadata.json" ] || { red "Missing $SRC — run install.sh from the win-clipboard folder."; exit 1; }

echo "Installing Windows Clipboard (Win+V) for GNOME Shell $VER..."

# 1. Copy the extension and compile its settings schema
rm -rf "$DEST"
mkdir -p "$DEST"
cp -r "$SRC/." "$DEST/"
if [ "$VER" -gt 48 ]; then
    # tell newer shells it is OK to load
    python3 - "$DEST/metadata.json" "$VER" <<'PY' || true
import json, sys
p, v = sys.argv[1], sys.argv[2]
m = json.load(open(p))
if v not in m["shell-version"]:
    m["shell-version"].append(v)
json.dump(m, open(p, "w"), indent=2)
PY
fi
glib-compile-schemas "$DEST/schemas"
green "  ✓ Files installed to $DEST"

# 2. Make sure user extensions are allowed and ours is in the enabled list
gsettings set org.gnome.shell disable-user-extensions false
python3 - "$UUID" <<'PY'
import ast, subprocess, sys
uuid = sys.argv[1]
cur = subprocess.run(["gsettings", "get", "org.gnome.shell", "enabled-extensions"],
                     capture_output=True, text=True).stdout.strip()
cur = cur.replace("@as ", "")
lst = ast.literal_eval(cur) if cur else []
if uuid not in lst:
    lst.append(uuid)
subprocess.run(["gsettings", "set", "org.gnome.shell", "enabled-extensions", str(lst)], check=True)
PY
gnome-extensions enable "$UUID" >/dev/null 2>&1 || true
green "  ✓ Extension enabled"

# 3. Free up Super+V (stock GNOME uses it for the notification list; Super+M still does that)
TRAY="$(gsettings get org.gnome.shell.keybindings toggle-message-tray 2>/dev/null || echo '')"
if echo "$TRAY" | grep -qi "<super>v"; then
    NEW="$(python3 -c "
import ast,sys
s=sys.argv[1].replace('@as ','')
l=[k for k in ast.literal_eval(s) if k.lower()!='<super>v']
print(str(l))" "$TRAY")"
    gsettings set org.gnome.shell.keybindings toggle-message-tray "$NEW"
    green "  ✓ Super+V freed (notification list is still on Super+M)"
fi

# 4. Is it already running?
if gnome-extensions info "$UUID" 2>/dev/null | grep -qiE "state: (active|enabled)"; then
    green "Done! Press Super+V (the Windows key + V) to open your clipboard history."
else
    echo
    green "Installed!"
    if [ "${XDG_SESSION_TYPE:-}" = "x11" ]; then
        yellow "Press Alt+F2, type  r  and press Enter (or log out and back in) to load it."
    else
        yellow "Log out and log back in once (or restart) to load it."
    fi
    yellow "After that, press Super+V (the Windows key + V) anywhere."
fi
echo "Settings:  gnome-extensions prefs $UUID"
