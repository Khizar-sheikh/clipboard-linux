#!/usr/bin/env bash
# Builds dist/gnome-shell-extension-win-clipboard_<version>_all.deb
# Usage: ./build-deb.sh            (no sudo needed)
set -euo pipefail

PKG="gnome-shell-extension-win-clipboard"
VERSION="${VERSION:-1.1.0}"
MAINTAINER="${MAINTAINER:-win-clipboard maintainers <win-clipboard@localhost>}"
UUID="win-clipboard@local"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD="$(mktemp -d)"
trap 'rm -rf "$BUILD"' EXIT
ROOT="$BUILD/$PKG"

# Extension (system-wide location, with its settings schema compiled)
EXT="$ROOT/usr/share/gnome-shell/extensions/$UUID"
mkdir -p "$EXT"
cp -r "$HERE/$UUID/." "$EXT/"
glib-compile-schemas "$EXT/schemas"

# One-time per-user enabler + autostart entry that runs it at first login
install -Dm755 "$HERE/packaging/files/win-clipboard-enable" "$ROOT/usr/bin/win-clipboard-enable"
install -Dm644 "$HERE/packaging/files/win-clipboard-enable.desktop" "$ROOT/etc/xdg/autostart/win-clipboard-enable.desktop"

# Docs
DOC="$ROOT/usr/share/doc/$PKG"
install -Dm644 "$HERE/packaging/debian/copyright" "$DOC/copyright"
install -Dm644 "$HERE/README.md" "$DOC/README.md"
printf '%s (%s) stable; urgency=low\n\n  * Release %s.\n\n -- %s  %s\n' \
    "$PKG" "$VERSION" "$VERSION" "$MAINTAINER" "$(date -R)" | gzip -9n > "$DOC/changelog.gz"

# Control files
mkdir -p "$ROOT/DEBIAN"
install -m755 "$HERE/packaging/debian/postinst" "$ROOT/DEBIAN/postinst"
echo "/etc/xdg/autostart/win-clipboard-enable.desktop" > "$ROOT/DEBIAN/conffiles"
SIZE="$(du -sk --exclude=DEBIAN "$ROOT" | cut -f1)"
cat > "$ROOT/DEBIAN/control" <<EOF
Package: $PKG
Version: $VERSION
Architecture: all
Maintainer: $MAINTAINER
Installed-Size: $SIZE
Depends: gnome-shell (>= 45), gnome-shell (<< 49)
Section: gnome
Priority: optional
Homepage: https://github.com/Khizar-sheikh/clipboard-linux
Description: Clipboard Linux - Windows-style clipboard history (Win+V) for GNOME
 Press Super+V (the Windows key + V) to open a panel with everything you
 copied: text and images. Click an item to paste it into the current app,
 pin items, delete them or clear all, just like Windows 10/11. Includes
 Emoji, Kaomoji and Symbols tabs, search, light/dark themes, and works on
 Wayland and X11. After installing, log out and back in, then press Super+V.
EOF
find "$ROOT" -type d -exec chmod 755 {} +
find "$ROOT/usr/share" -type f -exec chmod 644 {} +

mkdir -p "$HERE/dist"
OUT="$HERE/dist/${PKG}_${VERSION}_all.deb"
dpkg-deb --root-owner-group -Zxz --build "$ROOT" "$OUT" >/dev/null
echo "Built $OUT"
