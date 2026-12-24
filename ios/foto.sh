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
ask() {   # nome pagina tema secondi → PAGES = quante pagine servono (falso se l'app non risponde in tempo)
  n=$((n + 1)); echo "$n $1 $2 $3" > "$STATES/.c" && mv "$STATES/.c" "$STATES/comando.txt"
  local end=$((SECONDS + $4)) got pages
  while [ $SECONDS -lt $end ]; do
    got=; pages=
    { read -r got pages < "$STATES/fatto.txt"; } 2>/dev/null
    [ "$got" = "$n" ] && { PAGES=$pages; return 0; }
    sleep 0.1
  done
  return 1
}
photo() { xcrun simctl io "$DEVICE" screenshot --type=jpeg "$OUT/$1.jpg" >/dev/null 2>&1; }
# il primo avvio su un Mac di GitHub può essere molto lento
first=$(head -1 "$STATES/elenco.txt")
if ! ask "$first" 0 scuro 150; then
  echo "error: l'app non risponde all'avvio"; photo errore-avvio
  xcrun simctl spawn "$DEVICE" log show --last 5m --style compact --predicate 'process == "UltimateStats"' 2>/dev/null | tail -300 > "$OUT/registro.txt"
  cp ~/Library/Logs/DiagnosticReports/UltimateStats* "$OUT" 2>/dev/null
  exit 1
fi
missing=0
for theme in $THEMES; do
  while read -r name; do
    if ! ask "$name" 0 "$theme" 20; then
      echo "senza risposta: $name ($theme)"; missing=$((missing + 1)); photo "errore-$theme-$name"
      cp ~/Library/Logs/DiagnosticReports/UltimateStats* "$OUT" 2>/dev/null
      [ $missing -ge 4 ] && { echo "error: troppe schermate senza risposta"; exit 1; }
      # l'app si è chiusa: riparte dalla schermata dopo
      SIMCTL_CHILD_UI_STATI="$STATES" xcrun simctl launch --terminate-running-process "$DEVICE" "$APP" >/dev/null; sleep 5; continue
    fi
    last=$((PAGES > 7 ? 7 : PAGES)); page=0
    while :; do
      photo "$theme-$name-$page"
      page=$((page + 1)); [ "$page" -ge "$last" ] && break
      ask "$name" "$page" "$theme" 20 || break
    done
  done < "$STATES/elenco.txt"
done
cp "$STATES"/*.png "$OUT" 2>/dev/null   # immagine per la chat e schermate dell'iPad in orizzontale, disegnate dall'app
echo "foto: $(ls "$OUT"/*.jpg 2>/dev/null | wc -l), schermate senza risposta: $missing"
[ "$missing" = 0 ]
