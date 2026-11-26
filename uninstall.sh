#!/usr/bin/env bash
# Removes "Windows Clipboard (Win+V)".  Usage: ./uninstall.sh [--purge]
#   --purge  also deletes your saved clipboard history (~/.local/share/win-clipboard)
set -euo pipefail
UUID="win-clipboard@local"
DEST="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$UUID"
DATA="${XDG_DATA_HOME:-$HOME/.local/share}/win-clipboard"

gnome-extensions disable "$UUID" >/dev/null 2>&1 || true
python3 - "$UUID" <<'PY'
import ast, subprocess, sys
uuid = sys.argv[1]
cur = subprocess.run(["gsettings", "get", "org.gnome.shell", "enabled-extensions"],
                     capture_output=True, text=True).stdout.strip().replace("@as ", "")
lst = [e for e in (ast.literal_eval(cur) if cur else []) if e != uuid]
subprocess.run(["gsettings", "set", "org.gnome.shell", "enabled-extensions", str(lst)], check=True)
PY
rm -rf "$DEST"
echo "Extension removed."
if [ "${1:-}" = "--purge" ]; then
    rm -rf "$DATA"
    echo "Clipboard history deleted."
else
    echo "Your saved history is still in $DATA (run with --purge to delete it)."
fi
