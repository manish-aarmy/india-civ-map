#!/bin/bash
# waits for the writer driver, then runs: translation-notice review, then one reviewer pass per batch (Nemotron 3 Ultra first via --big)
cd /workspace/civi/eligibility/precheck

fetch() { # $1 = marker file name that must exist in the remote dir, $2 = remote file to fetch, $3 = local path
  D=$(ssh -i /home/box/oracle/rakazo_key -o StrictHostKeyChecking=no ubuntu@137.23.55.177 "for d in /srv/agent-files/opencode/work/*; do [ -f \$d/$1 ] && [ -f \$d/$2 ] && echo \$d; done | tail -1")
  [ -n "$D" ] && ssh -i /home/box/oracle/rakazo_key -o StrictHostKeyChecking=no ubuntu@137.23.55.177 "cat $D/$2" > "$3"
}
# translation notices (T1-T5)
timeout 1200 python3 /workspace/rakazo-fallback/opencode/opencode-job.py run "Follow INSTRUCTIONS.md in the working directory and write review_out.json. Work only from the files here; do NOT use web search; do not ask questions. Reply with the number of items." --dir jobs/rv_tr --big --timeout 1000 > res/job_rvtr.log 2>&1
fetch review_in.json review_out.json res/review_out_tr.json
echo "rv_tr done $(date +%T) $(wc -c < res/review_out_tr.json)" >> res/progress.txt
for n in 1 2 3 4 5 6; do
  while [ ! -s res/out_$n.json ]; do sleep 20; done
  mkdir -p jobs/r$n; cp in/INSTRUCTIONS.md jobs/r$n/INSTRUCTIONS.md; cp REVIEW_INSTRUCTIONS.md jobs/r$n/; cp in/batch_$n.json jobs/r$n/; cp res/out_$n.json jobs/r$n/out_$n.json
  timeout 1500 python3 /workspace/rakazo-fallback/opencode/opencode-job.py run "Follow REVIEW_INSTRUCTIONS.md (and INSTRUCTIONS.md) for batch $n: read batch_$n.json and out_$n.json and write review_$n.json in the current directory. Work only from the files here; do NOT use web search; do not ask questions. Reply with the counts." --dir jobs/r$n --big --timeout 1300 > res/job_r$n.log 2>&1
  fetch REVIEW_INSTRUCTIONS.md review_$n.json res/review_$n.json
  echo "review $n done $(date +%T) $(wc -c < res/review_$n.json)" >> res/progress.txt
done
