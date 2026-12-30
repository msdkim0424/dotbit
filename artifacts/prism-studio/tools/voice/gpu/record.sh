#!/bin/bash
# Records every line on the list, listens to every take, keeps the best one of each and makes the MP3s.
#   ./record.sh LINES.tsv    LINES.tsv: what `node tools/voice/enumerate.ts --missing` prints
# The result is in final/: the MP3s, made.json, and the recordings behind them (masters/).
# All 8,000 lines take about two hours. A stopped run picks up where it was; delete out/ to start over.
set -euo pipefail
cd "$(dirname "$0")"; source env.sh

# round NAME JOBS TAKES TEMP SEED: say every job, cut away the run-ups, listen to all of it.
round() {
  [ -s "$2" ] && [ ! -f "out/$1.done" ] || return 0
  echo "== $1: $(wc -l < "$2") jobs, $3 takes each  $(date +%T)"
  python -u say.py "$2" "out/$1.said" --takes "$3" --temp "$4" --seed "$5"
  python cut.py "$2" "out/$1.said" "out/$1"
  python -u score.py "$2" "out/$1" "out/$1.scores.jsonl"
  python -u choose_word.py "$2" "out/$1" "out/$1.choice.jsonl"
  case $1 in slow*|extra*) python -u align.py "$2" "out/$1" "out/$1.align.jsonl";; esac
  touch "out/$1.done"
}

choose() {
  [ ! -s out/jobs/lines.jsonl ] || python pick.py out/jobs/lines.jsonl out/lines.json $(ls -d out/lines[1-9])
  [ ! -s out/jobs/slow.jsonl ] || python pick_slow.py out/jobs/slow.jsonl out/slow.json $(ls -d out/slow[1-9])
}

python jobs.py "$1" out/jobs; P=()
if [ -s out/jobs/lines.jsonl ]; then
  round lines1 out/jobs/lines.jsonl 4 1.2 1
  python pick.py out/jobs/lines.jsonl out/lines.json out/lines1; cp -n out/lines.redo.jsonl out/jobs/lines2.jsonl || true
  round lines2 out/jobs/lines2.jsonl 10 1.2 2
  python pick.py out/jobs/lines.jsonl out/lines.json $(ls -d out/lines[12]); [ -f out/jobs/lines3.jsonl ] || python jobs.py --calmer out/lines.redo.jsonl out/jobs/lines3.jsonl
  round lines3 out/jobs/lines3.jsonl 14 1.2 3
  P+=(out/lines.json)
fi
if [ -s out/jobs/slow.jsonl ]; then
  round slow1 out/jobs/slow.jsonl 6 1.1 4
  python pick_slow.py out/jobs/slow.jsonl out/slow.json out/slow1; cp -n out/slow.redo.jsonl out/jobs/slow2.jsonl || true
  round slow2 out/jobs/slow2.jsonl 8 1.1 5
  P+=(out/slow.json)
fi
if [ -s out/jobs/extra.jsonl ]; then
  round extra1 out/jobs/extra.jsonl 6 1.1 6
  [ -f out/sounds.json ] || python -u sounds.py out/sounds $(ls -d out/slow[1-9] out/extra1 2> /dev/null)
  P+=(out/sounds.json)
fi
# A clip that sounds wrong as an MP3 is dropped, and the next best take of it gets its turn.
for turn in 1 2 3 4; do
  choose; python finish.py final "${P[@]}"; python verify.py final out/final
  [ -s out/final.wrong ] || break
done
echo "RECORDED $(date +%T)"
