import {readFileSync} from 'node:fs';
import {resolve,join,basename} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
export const hash=(x,n=32)=>createHash('sha256').update(x).digest('hex').slice(0,n);
const json=file=>JSON.parse(readFileSync(file,'utf8'));
const root=resolve(process.env.ZUSE_RUNS || '../zuse-code/evals/runs');
const rerun='20261219T075116Z-4fa6c786';
const merged=json(join(root,rerun,'combined-results.json'));
const selected=new Set(merged.tasks.map(t=>t.trial_id));
export const names={'humanevalfix':'HumanEvalFix','quixbugs':'QuixBugs','swe-bench-lite':'SWE-bench Lite'};
export const rows=[];
for(const run of [merged.original_run,rerun]){
 const summary=json(join(root,run,'summary.json'));
 for(const t of summary.tasks){
  const dir=join(root,run,'harbor',t.benchmark,basename(t.artifacts.trial.replaceAll('\\','/')));
  const r=json(join(dir,'result.json'));
  assert.equal(r.id,t.trial_id);
  const events=readFileSync(join(dir,'agent/native.jsonl'),'utf8').trim().split(/\r?\n/).map(JSON.parse);
  const steps=[];
  let input=0,output=0,cached=0;
  for(const {message:m,timestamp} of events){
   if(!['assistant','toolResult'].includes(m?.role))continue;
   const gen=m.role==='assistant', u=m.usage, end=Date.parse(timestamp);
   const step={kind:gen?'generation':'tool',name:gen?'Model response':m.toolName,
    start:end-(m.durationMs??0),end,error:gen?m.stopReason==='error':!!m.isError};
   if(gen){
    input+=u.input+u.cacheRead; output+=u.output; cached+=u.cacheRead;
    step.usage={input:u.input,cache_read_input_tokens:u.cacheRead,output:u.output,total:u.input+u.output+u.cacheRead};
   }
   steps.push(step);
  }
  if(t.input_tokens!=null)assert.equal(input,t.input_tokens);
  if(t.output_tokens!=null)assert.equal(output,t.output_tokens);
  const task=t.task_id.split('/').at(-1).split('__').at(-1);
  const current=selected.has(t.trial_id);
  const broken=(!t.reward_valid || (run===merged.original_run && ['pytest-11148','pytest-7220','pytest-8365'].includes(task)));
  const status=broken?'Verifier error':t.agent_timeout?'Timeout':t.success?'Passed':'Failed checks';
  const issue=broken?(task.startsWith('pytest')?'Verifier installed pytest 0.1.dev1. Tests could not start.':'Astropy setup could not import setuptools.dep_util. No reward recorded.'):
   t.agent_timeout?'Agent exceeded the 50-minute deadline. Token usage covers recorded steps only.':
   task==='pytest-7220'?'Traceback reported a relative path instead of the required absolute path.':
   task==='pytest-8365'?'The temporary directory name did not fall back to pytest-of-unknown.':
   t.success?'':t.checks.failed+' required check(s) failed.';
  rows.push({run,trial:r.id,trace:hash('zuse/'+run+'/'+r.id),task,key:t.task_id,bench:names[t.benchmark],
    current,phase:run===rerun?'Rerun':'Original',status,issue,raw:t.reward,success:t.success,checks:broken?null:t.checks,
    model:summary.model.model,prompt:summary.prompt_version,commit:summary.zuse_commit,source:summary.source_hash,
    started:r.started_at,finished:r.finished_at,agent:r.agent_execution,verifier:r.verifier,
    seconds:t.execution_time_seconds,totalSeconds:t.total_time_seconds,calls:t.llm_calls,tools:t.tool_calls,
    errors:t.failed_tool_calls,limited:t.rate_limit_responses,retries:t.http_retries,wait:t.rate_limit_wait_ms/1000,
    input,output,cached,tokens:input+output,partial:t.input_tokens==null,steps});
 }
}
assert.equal(rows.length,92);
assert.equal(new Set(rows.filter(r=>r.current).map(r=>r.key)).size,90);
assert.equal(rows.filter(r=>r.current).length,90);
assert.equal(rows.filter(r=>r.current&&r.success).length,73);
assert.equal(rows.filter(r=>r.current&&r.status==='Verifier error').length,2);
assert.equal(rows.reduce((a,r)=>a+r.limited,0),30);
