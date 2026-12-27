#!/bin/bash
# Throwaway: finds out what stops an Intel Mac on GitHub reporting a new wallpaper.
set -u
kind=$1
work=$RUNNER_TEMP/probe
mkdir -p "$work/data"
solid='/System/Library/Desktop Pictures/Solid Colors'
cp "$solid/Black.png" "$work/a.png"
cp "$solid/Silver.png" "$work/b.png"

cat > "$work/read.js" <<'EOF'
ObjC.import('AppKit');
function run() {
  const url = $.NSWorkspace.sharedWorkspace.desktopImageURLForScreen($.NSScreen.screens.objectAtIndex(0));
  return url.isNil() ? 'nothing' : ObjC.unwrap(url.path);
}
EOF
cat > "$work/set.js" <<'EOF'
ObjC.import('AppKit');
function run(argv) {
  const error = Ref();
  const done = $.NSWorkspace.sharedWorkspace.setDesktopImageURLForScreenOptionsError(
    $.NSURL.fileURLWithPath(argv[0]), $.NSScreen.screens.objectAtIndex(0), $.NSMutableDictionary.dictionary, error);
  return done ? 'accepted' : 'refused';
}
EOF

look() { osascript -l JavaScript "$work/read.js" 2>&1; }

try_set() {
  local file=$1 when=$2 answer found=no
  answer=$(osascript -l JavaScript "$work/set.js" "$file" 2>&1)
  for second in 1 2 3 4 5 6 7 8 9 10; do
    if [ "$(look)" = "$file" ]; then found="yes, after about ${second}s"; break; fi
    sleep 1
  done
  echo "RESULT [$kind] $when: call $answer; reported: $found; now $(look)"
}

state() {
  echo "STATE [$kind] $1: load $(sysctl -n vm.loadavg)"
  ps -axo pid,etime,pcpu,comm | grep -i -E 'wallpaper|WindowServer|Dock.app' | grep -v grep
}

uptime
state start
echo "START [$kind] $(look)"
app=apps/desktop/release/mac/Deskmood.app/Contents/MacOS/Deskmood
export DESKMOOD_DATA_DIR=$work/data

case $kind in
  control)
    try_set "$work/a.png" 'no app, first'
    sleep 30
    try_set "$work/b.png" 'no app, second'
    ;;
  app | app-nogpu)
    flags=()
    [ "$kind" = app-nogpu ] && flags=(--disable-gpu)
    DESKMOOD_DRY_RUN=1 "$app" ${flags[@]+"${flags[@]}"} > "$work/app.log" 2>&1 &
    pid=$!
    sleep 25
    state 'app open'
    try_set "$work/a.png" 'app open'
    kill "$pid"
    sleep 5
    try_set "$work/b.png" 'app closed'
    echo '--- app log'; tail -15 "$work/app.log"
    ;;
  selftest-nogpu)
    DESKMOOD_ALLOW_DESKTOP_CHANGES=1 "$app" --disable-gpu "--self-test=$work/result.json" > "$work/app.log" 2>&1 &
    pid=$!
    for _ in $(seq 1 90); do [ -s "$work/result.json" ] && break; sleep 1; done
    sleep 2
    kill "$pid" 2> /dev/null
    grep -v '"ok": true' "$work/result.json"
    echo '--- app log'; tail -15 "$work/app.log"
    try_set "$work/a.png" 'after self-test'
    ;;
esac

state end
echo '--- wallpaper service log'
log show --last 4m --style compact --predicate 'process CONTAINS[c] "wallpaper" AND messageType >= 16' 2> /dev/null | tail -25 | cut -c1-260
killall WallpaperAgent && sleep 8
try_set "$work/b.png" 'wallpaper service restarted (b)'
try_set "$work/a.png" 'wallpaper service restarted (a)'
exit 0
