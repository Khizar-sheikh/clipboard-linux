#!/usr/bin/env bash
# Builds dist/win-clipboard@local.shell-extension.zip (with the compiled schema),
# installable with:  gnome-extensions install --force dist/win-clipboard@local.shell-extension.zip
set -euo pipefail
UUID="win-clipboard@local"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD="$(mktemp -d)"
trap 'rm -rf "$BUILD"' EXIT

cp -r "$HERE/$UUID/." "$BUILD/"
glib-compile-schemas "$BUILD/schemas"
mkdir -p "$HERE/dist"
OUT="$HERE/dist/$UUID.shell-extension.zip"
rm -f "$OUT"
(cd "$BUILD" && python3 -c "
import os, sys, zipfile
with zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk('.'):
        for f in sorted(files):
            p = os.path.join(root, f)
            z.write(p, os.path.relpath(p, '.'))
" "$OUT")
echo "Built $OUT"
