#!/bin/bash
# Fotografa ogni schermata dell'app nel simulatore, con gli stati preparati da engine/test/stati.mjs (dati inventati).
#   ./foto.sh SIMULATORE CARTELLA_STATI CARTELLA_FOTO [scuro|chiaro …]
# L'app (configurazione Debug) deve essere già installata nel simulatore, acceso.
set -u
DEVICE=$1; STATES=$2; OUT=$3; shift 3
THEMES=${*:-scuro chiaro}
APP=it.ultimatestats.app
mkdir -p "$OUT"; rm -f "$STATES/comando.txt" "$STATES/fatto.txt"
xcrun simctl status_bar "$DEVICE" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3 || true
SIMCTL_CHILD_UI_STATI="$STATES" xcrun simctl launch --terminate-running-process "$DEVICE" "$APP" || exit 1
n=0
ask() {   # nome pagina tema → numero di pagine (vuoto se l'app non risponde)
  n=$((n + 1)); echo "$n $1 $2 $3" > "$STATES/.c" && mv "$STATES/.c" "$STATES/comando.txt"
  for _ in $(seq 1 100); do
    read -r got pages 2>/dev/null < "$STATES/fatto.txt" && [ "${got:-}" = "$n" ] && { PAGES=$pages; return 0; }
    sleep 0.1
  done
  return 1
}
missing=0
for theme in $THEMES; do
  while read -r name; do
    if ! ask "$name" 0 "$theme"; then
      echo "senza risposta: $name ($theme)"; missing=$((missing + 1))
      # l'app si è chiusa: riparte dalla schermata dopo
      SIMCTL_CHILD_UI_STATI="$STATES" xcrun simctl launch --terminate-running-process "$DEVICE" "$APP" >/dev/null; sleep 2; continue
    fi
    last=$((PAGES > 7 ? 7 : PAGES)); page=0
    while :; do
      xcrun simctl io "$DEVICE" screenshot --type=jpeg "$OUT/$theme-$name-$page.jpg" >/dev/null 2>&1
      page=$((page + 1)); [ "$page" -ge "$last" ] && break
      ask "$name" "$page" "$theme" || break
    done
  done < "$STATES/elenco.txt"
done
echo "foto: $(ls "$OUT"/*.jpg 2>/dev/null | wc -l), schermate senza risposta: $missing"
[ "$missing" = 0 ]
