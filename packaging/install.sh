#!/bin/sh
# Installs 3D Maker Suite or its connector for this user (ADR-0011): copies it to the install dir and
# adds an app menu entry. Run it from the extracted folder: ./install.sh. Running a newer one updates
# the install. Which product it is comes from product.json (packaging/build.mjs).
#
# ./install.sh --headless [--hub-url URL --pairing-code CODE [--name NAME]]   (the connector only)
#   For a Raspberry Pi or a Linux server with no screen (ADR-0024): instead of the app menu entry it
#   writes a systemd user service that starts the connector at boot and brings it back after a crash.
#   The hub address, code and name can also come from CONNECTOR_HUB_URL, CONNECTOR_PAIRING_CODE and
#   CONNECTOR_NAME. They go in the service's Environment=; the first start pairs, and the pairing
#   stays in the data folder, so the code is ignored from then on. Without them, an existing
#   service keeps the ones it has. A new --hub-url alone moves a paired connector to a hub that
#   moved (6.3.0 Step 7b): it keeps its pairing.
#
# ./install.sh --uninstall [--delete-data] [--delete-sync] [--yes] [--wait-pid PID]
#   Removes what an install made (6.3.0 Step 7c): stops the program, unpairs the connector with its
#   hub, then deletes the install folder, the app menu entry, the autostart entry (LaunchAgent or
#   .desktop), the systemd service and, on macOS, the .app it runs from. The install keeps a copy of
#   this script, and the app runs it (detached, with --wait-pid of its own process). The data
#   folder goes only with --delete-data and the connector's sync folder only with --delete-sync;
#   without --yes and without those flags a terminal is asked, default No. Project files are never
#   touched. Linger (loginctl) stays as it is: other services of the user may need it.
set -eu
src=$(cd "$(dirname "$0")" && pwd)
usage() {
  echo "Usage: ./install.sh [--headless [--hub-url URL] [--pairing-code CODE] [--name NAME]]" >&2
  echo "       ./install.sh --uninstall [--delete-data] [--delete-sync] [--yes] [--wait-pid PID]" >&2
  exit 2
}
headless=
uninstall=
del_data=
del_sync=
yes=
wait_pid=
hub=${CONNECTOR_HUB_URL:-}
code=${CONNECTOR_PAIRING_CODE:-}
cname=${CONNECTOR_NAME:-}
while [ $# -gt 0 ]; do
  case $1 in
    --headless) headless=1 ;;
    --uninstall) uninstall=1 ;;
    --delete-data) del_data=1 ;;
    --delete-sync) del_sync=1 ;;
    --yes) yes=1 ;;
    --wait-pid)
      [ $# -ge 2 ] || usage
      wait_pid=$2
      shift
      ;;
    --hub-url | --pairing-code | --name)
      [ $# -ge 2 ] || usage
      case $1 in
        --hub-url) hub=$2 ;;
        --pairing-code) code=$2 ;;
        --name) cname=$2 ;;
      esac
      shift
      ;;
    *) usage ;;
  esac
  shift
done
product() { "$src/node/bin/node" -p "require(process.argv[1]).$1" "$src/product.json"; }
id=$(product id)
name=$(product name)
if [ -n "$headless" ] && [ "$id" != 3d-maker-suite-connector ]; then
  echo "--headless is for the connector. $name starts from its app menu entry, or run it with Docker." >&2
  exit 2
fi
share=${XDG_DATA_HOME:-$HOME/.local/share}

if [ -n "$uninstall" ]; then
  [ -n "$id" ] || exit 1
  # The data folder holds the install folder (`<data>/install`) on Linux and macOS.
  if [ "$(uname)" = Darwin ]; then
    home_data=$HOME/Library/Application\ Support/$id
    label=com.3dmakersuite.login
    [ "$id" = 3d-maker-suite-connector ] && label=com.3dmakersuite.connector.login
  else
    home_data=$share/$id
  fi
  data=${APP_DATA_DIR:-$home_data}
  dir=$home_data/install
  unit=${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/$id.service
  ask() {
    [ -z "$yes" ] && [ -t 0 ] || return 1
    printf '%s [y/N] ' "$1"
    read -r answer || return 1
    case $answer in y | Y | yes | YES) return 0 ;; *) return 1 ;; esac
  }
  [ -n "$del_data" ] || ! ask "Also delete $name's data in $data? (can't be undone)" || del_data=1
  if [ "$id" = 3d-maker-suite-connector ]; then
    [ -n "$del_sync" ] || ! ask "Also delete the sync folder $HOME/3D Maker Suite? (can't be undone)" || del_sync=1
  else
    del_sync=
  fi

  # Stop it: the app's own process first (it asked for this), else the service and the launcher.
  if [ -n "$wait_pid" ]; then
    i=0
    while kill -0 "$wait_pid" 2> /dev/null && [ "$i" -lt 30 ]; do
      sleep 1
      i=$((i + 1))
    done
  fi
  if [ -f "$unit" ]; then
    systemctl --user stop "$id.service" 2> /dev/null || true
    systemctl --user disable "$id.service" 2> /dev/null || true
  fi
  # ponytail: pkill -f matches the launcher's command line; a NAS shell with no pkill leaves a
  # running program to stop by hand.
  for l in "$dir/launcher.mjs" "$src/launcher.mjs"; do pkill -f "$l" 2> /dev/null || true; done
  sleep 1
  # The hub is told to drop this device (best effort: an unreachable hub keeps it listed offline).
  if [ "$id" = 3d-maker-suite-connector ] && [ -x "$src/node/bin/node" ]; then
    "$src/node/bin/node" "$src/launcher.mjs" --unpair || echo "Not unpaired with the hub; revoke it in Settings -> Hub." >&2
  fi

  # Settings -> Start at login writes ~/.config/autostart whatever XDG_CONFIG_HOME says (autostart.ts).
  rm -f "$share/applications/$id.desktop" "${XDG_CONFIG_HOME:-$HOME/.config}/autostart/$id.desktop"     "$HOME/.config/autostart/$id.desktop" "$unit"
  [ -n "${label:-}" ] && rm -f "$HOME/Library/LaunchAgents/$label.plist"
  [ -f "$unit" ] || systemctl --user daemon-reload 2> /dev/null || true
  [ -n "$del_sync" ] && rm -rf "${HOME:?}/3D Maker Suite"
  rm -rf "${dir:?}"
  [ -n "$del_data" ] && rm -rf "${data:?}"
  case $src in
    *.app/Contents/Resources) rm -rf "${src%/Contents/Resources}" ;;
  esac
  echo "$name was removed."
  exit 0
fi

dir=$share/$id/install
mkdir -p "$dir/versions" "$share/applications"
rm -rf "$dir/node"
cp -R "$src/node" "$src/launcher.mjs" "$src/loader.html" "$src/product.json" "$src/icon.png" "$dir/"
cp "$src/install.sh" "$dir/"
cp -R "$src/versions/." "$dir/versions/"
echo "Installed to $dir"

if [ -z "$headless" ]; then
  cat > "$share/applications/$id.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=$name
Exec="$dir/node/bin/node" "$dir/launcher.mjs"
Icon=$dir/icon.png
Terminal=false
Categories=Utility;
EOF
  echo "Start it from the app menu, or run: \"$dir/node/bin/node\" \"$dir/launcher.mjs\""
  exit 0
fi

# Headless: a systemd user service.
unit=${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/$id.service
mkdir -p "$(dirname "$unit")"
# One Environment= line, quoted for systemd: \ and " escaped, % doubled.
env_line() {
  printf 'Environment="%s=%s"\n' "$1" "$(printf '%s' "$2" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/%/%%/g')"
}
env_lines=
if [ -n "$hub$code$cname" ]; then
  [ -n "$hub" ] && env_lines="$(env_line CONNECTOR_HUB_URL "$hub")
"
  [ -n "$code" ] && env_lines="$env_lines$(env_line CONNECTOR_PAIRING_CODE "$code")
"
  [ -n "$cname" ] && env_lines="$env_lines$(env_line CONNECTOR_NAME "$cname")
"
elif [ -f "$unit" ]; then
  env_lines=$(grep '^Environment=' "$unit" || true)
fi
# Written for this user only: it may hold a pairing code until the first start has used it.
old_umask=$(umask)
umask 077
cat > "$unit" <<EOF
[Unit]
Description=$name
After=network-online.target
Wants=network-online.target

[Service]
ExecStart="$dir/node/bin/node" "$dir/launcher.mjs" --background --headless
# The launcher exits 0 for a stop the connector asked for (Stop connector, systemctl stop) and
# non-zero when its program crashed or was killed, which is the one to restart.
Restart=on-failure
RestartSec=5
${env_lines}
[Install]
WantedBy=default.target
EOF
umask "$old_umask"

# Without linger the service stops when the user's last session ends, and doesn't start at boot.
me=$(id -un)
if ! loginctl enable-linger "$me" 2> /dev/null; then
  echo "To start it at boot with nobody signed in, run this once as an administrator:"
  echo "  sudo loginctl enable-linger $me"
fi
if ! systemctl --user daemon-reload 2> /dev/null; then
  echo "systemd's user manager isn't running for this session, so the service can't be started." >&2
  echo "Sign in again (not with su), or run: sudo loginctl enable-linger $me, then run this again." >&2
  exit 1
fi
systemctl --user enable "$id.service" 2> /dev/null
systemctl --user restart "$id.service"
echo "Service installed and started: $unit"
echo "Status:  systemctl --user status $id"
echo "Log:     journalctl --user -u $id   (and $dir/logs/server.log)"
