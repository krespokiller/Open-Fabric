#!/bin/sh
# sweep.sh BRIEF SET OUT -- args of score.mjs. Scores in 2 processes with low priority and adds up.
cd "$(dirname "$0")"; b=$1; s=$2; o=$3; shift 3
for i in 0 1; do nice -n 19 node score.mjs --brief $b --set $s --shard $i/2 --json $o.$i.json "$@" > $o.$i.log 2>&1 & done; wait
node -e '
const fs=require("fs");const o=process.argv[1];const all=[0,1].flatMap(i=>JSON.parse(fs.readFileSync(`${o}.${i}.json`)));
const s=all.filter(x=>x.kind==="sound"),d=all.filter(x=>x.kind==="defect");
console.log(`checks ${all[0].checks} wrong ${all[0].wrong}  sound ${s.filter(x=>!x.failed.length).length}/${s.length}  caught ${d.filter(x=>x.failed.length).length}/${d.length}`);
if(!process.argv[2]){console.log("false alarms:",s.filter(x=>x.failed.length).map(x=>x.name+" ["+x.failed.join(",")+"]").join("; ")||"none");console.log("missed:",d.filter(x=>!x.failed.length).map(x=>x.name).join(" ")||"none")}' $o "$BLIND"
