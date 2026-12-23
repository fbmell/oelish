#!/bin/sh
# Syntakstjek af alle moduler som ES-moduler (`node --check fil.js` læser dem som CommonJS og overser fx en ' midt i en streng).
cd "$(dirname "$0")/.." || exit 1
ok=0
for f in js/*.js js/views/*.js js/lib/*.js; do node --input-type=module --check < "$f" 2>/dev/null || { echo "FEJL: $f"; node --input-type=module --check < "$f" 2>&1 | sed -n 1,4p; ok=1; }; done
[ $ok = 0 ] && echo "alle moduler ok"
exit $ok
