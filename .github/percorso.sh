#!/bin/bash
# Percorso nelle schermate nel simulatore (prova di interfaccia), da eseguire in ios/ dopo «build-for-testing».
#   percorso.sh calma SECONDI               aspetta che il carico della macchina scenda, al massimo per quei secondi
#   percorso.sh avvia SIMULATORE CARTELLA   comincia in sottofondo e torna subito
#   percorso.sh attendi CARTELLA SECONDI    aspetta la fine, al massimo per quei secondi
#   percorso.sh esito CARTELLA              stampa il rapporto; riesce solo se il percorso è riuscito
# Il flusso alterna «attendi» e un caricamento: se si congela tutta la macchina (succede con iOS 27) resta ciò che si era già visto.
# Se il percorso resta fermo con l'app aperta, l'app viene interrotta: iOS scrive un rapporto con ciò che stava eseguendo.
set -u
case $1 in
# appena acceso il simulatore avvia centinaia di processi: con la macchina sommersa la prova si blocca
calma) end=$((SECONDS + $2)); while load=$(uptime | sed 's/.*averages*: *//; s/[ ,].*//'); echo "carico $load"; [ "${load%%.*}" -ge 25 ] && [ $SECONDS -lt $end ]; do sleep 15; done; exit 0;;
avvia) mkdir -p "$3"; rm -f "$3/finito"; nohup "$0" guida "$2" "$3" > "$3/guida.txt" 2>&1 < /dev/null & exit 0;;
attendi) end=$((SECONDS + $3)); while [ ! -e "$2/finito" ] && [ $SECONDS -lt $end ]; do sleep 2; done; tail -3 "$2/stato-app.txt" 2>/dev/null; exit 0;;
esito) cat "$2/guida.txt"; [ "$(cat "$2/finito" 2>/dev/null)" = 0 ]; exit $?;;
esac
shift
DEVICE=$1; OUT=$2; LIMIT=${LIMIT:-660}; STILL=${STILL:-60}
REPORTS=~/Library/Logs/DiagnosticReports
mkdir -p "$OUT"; LOG=$OUT/percorso.log; STATE=$OUT/stato-app.txt; : > "$LOG"; : > "$STATE"
rm -f "$OUT/uscita"
nohup bash -c 'xcodebuild -project UltimateStats.xcodeproj -scheme UltimateStats -configuration Debug \
  -destination "id=$1" -derivedDataPath build ICLOUD_ENABLED=NO -parallel-testing-enabled NO \
  -collect-test-diagnostics never test-without-building; echo $? > "$2/uscita"' _ "$DEVICE" "$OUT" > "$LOG" 2>&1 < /dev/null &
size=0; still=0; stopped=0; shown=0
while [ ! -s "$OUT/uscita" ] && [ $SECONDS -lt "$LIMIT" ]; do
  sleep 5
  lines=$(wc -l < "$LOG"); lines=$((lines))
  [ "$lines" -gt "$shown" ] && sed -n "$((shown + 1)),${lines}p" "$LOG" | grep -E 't = +[0-9.]+s [^ ]|t = +[0-9.]+s     (Tap|Wait)|Test Case|error:|TEST '
  shown=$lines
  now=$(wc -c < "$LOG"); if [ "$now" = "$size" ]; then still=$((still + 5)); else still=0; size=$now; fi
  app=$(ps -axo pid=,pcpu=,rss=,comm= | grep '/UltimateStats$' | head -1)
  # la macchina: carico, memoria libera, i due processi più grandi
  free=$(vm_stat 2>/dev/null | awk '/Pages (free|inactive)/ { n += $NF } END { print int(n * 16 / 1024) }')
  big=$(ps -axo rss=,comm= | sort -rn 2>/dev/null | head -2 | awk '{ n = split($2, p, "/"); printf "%s %dMB  ", p[n], $1 / 1024 }')
  echo "$(date -u +%T) fermo ${still}s ${app:-assente} | $(uptime | sed 's/.*averages*: *//') | liberi ${free}MB | $big" >> "$STATE"
  if [ -n "$app" ] && [ "$still" -ge "$STILL" ] && [ $stopped = 0 ]; then
    stopped=1; set -- $app
    echo "$(date -u +%T) percorso fermo: app interrotta" | tee -a "$STATE"
    kill -ABRT "$1"
  fi
done
rc=$(cat "$OUT/uscita" 2>/dev/null || echo tempo)
if [ "$rc" != 0 ]; then
  for _ in 1 2 3 4 5 6; do ls "$REPORTS"/UltimateStats* >/dev/null 2>&1 && break; sleep 5; done
  sleep 2; cp "$REPORTS"/UltimateStats* "$OUT" 2>/dev/null
  report=$( { echo "uscita $rc"
              grep -E 'error:|Test Case|TEST ' "$LOG" | head -8
              echo '--- ultime azioni'; grep -E 't = +[0-9.]+s' "$LOG" | tail -12
              echo '--- app'; tail -8 "$STATE"
              echo '--- che cosa eseguiva'
              python3 - "$OUT" <<'P'
import glob, json, sys
for path in sorted(glob.glob(sys.argv[1] + '/UltimateStats*.ips'))[-1:]:
    body = json.loads(open(path).read().split('\n', 1)[1])
    images = body.get('usedImages', [])
    main = [t for t in body.get('threads', []) if t.get('queue') == 'com.apple.main-thread' or t.get('triggered')] or body['threads'][:1]
    for frame in main[0]['frames'][:110]:
        image = images[frame['imageIndex']].get('name', '?') if frame.get('imageIndex', -1) < len(images) else '?'
        print(image, frame.get('symbol', hex(frame.get('imageOffset', 0)))[:130], frame.get('sourceFile', ''), frame.get('sourceLine', ''))
P
            } 2>&1 | cut -c1-200 )
  echo "$report" | tee "$OUT/esito.txt"
  echo "::error title=Percorso nelle schermate::$(echo "$report" | sed 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
fi
echo "$rc" > "$OUT/finito"
