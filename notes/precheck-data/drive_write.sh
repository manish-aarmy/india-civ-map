#!/bin/bash
# sequential writer passes (MiniMax M3.1 Flash on NIM via opencode-job); results fetched from the job work dir
cd /workspace/civi/eligibility/precheck
for n in "$@"; do
  timeout 1200 python3 /workspace/rakazo-fallback/opencode/opencode-job.py run "Follow INSTRUCTIONS.md. Process batch_$n.json and write out_$n.json in the current directory (a valid JSON list, UTF-8). Work only from the files in this directory: do NOT use web search, do not ask questions, do not edit other files. When finished reply with the number of findings." --dir jobs/w$n --model nim/minimax-m3.1-flash --timeout 1000 > res/job_$n.log 2>&1
  ssh -i /home/box/oracle/rakazo_key -o StrictHostKeyChecking=no ubuntu@137.23.55.177 "for d in /srv/agent-files/opencode/work/*; do [ -f \$d/batch_$n.json ] && [ -f \$d/out_$n.json ] && [ -f \$d/INSTRUCTIONS.md ] && echo \$d; done | tail -1" > res/dir_$n.txt
  D=$(cat res/dir_$n.txt); [ -n "$D" ] && ssh -i /home/box/oracle/rakazo_key -o StrictHostKeyChecking=no ubuntu@137.23.55.177 "cat $D/out_$n.json" > res/out_$n.json
  echo "batch $n done $(date +%T) $(wc -c < res/out_$n.json)" >> res/progress.txt
done
