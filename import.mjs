import {api} from './api.mjs';
import {rows,hash} from './data.mjs';
import {existsSync,readFileSync,appendFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.cache',{recursive:true});
const journal='.cache/import.log';
const done=new Set(existsSync(journal)?readFileSync(journal,'utf8').split('\n'):[]);
const record=k=>{done.add(k);appendFileSync(journal,k+'\n')};
const datasets=new Map((await api('v2/datasets')).data.map(d=>[d.name,d.id]));
const attr=v=>Array.isArray(v)?{arrayValue:{values:v.map(attr)}}:{stringValue:typeof v==='string'?v:JSON.stringify(v)};
const ns=ms=>String(BigInt(ms)*1000000n);
const prefix=(key,obj)=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[key+k,v]));
async function upload(r){
 if(done.has(r.trace))return;
 const datasetName=r.bench;
 if(!datasets.has(datasetName)){
  const d=await api('v2/datasets',{name:datasetName,description:'Frozen Zuse benchmark selection. Task identifiers only. Hidden tests stay in Harbor.'});
  datasets.set(datasetName,d.id);
 }
 const item=hash('dataset/'+r.key);
 if(!done.has(item)){
  await api('dataset-items',{datasetName,id:item,input:{task:r.key},expectedOutput:{resolved:true}});
  record(item);
 }
 const root=hash(r.trace+'/root',16), environment=r.current?'eval':'superseded';
 const experiment=hash(r.run+'/'+r.bench);
 const fields={benchmark:r.bench,task:r.key,run:r.run,trial:r.trial,attempt:r.phase,selection:r.current?'Current':'Superseded',outcome:r.status,prompt:r.prompt,model:r.model,source:r.source,usage:r.partial?'partial':'complete'};
 const common={'langfuse.environment':environment,'langfuse.trace.name':r.bench,'langfuse.trace.tags':[r.bench,r.phase,r.status],
 'langfuse.release':r.commit,'langfuse.version':r.prompt,'session.id':r.run,
 ...prefix('langfuse.experiment.',{id:experiment,name:r.phase+' · '+r.bench+' · '+r.run,'dataset.id':datasets.get(datasetName),'item.id':item,'item.root_observation_id':root})};
 const span=(id,parent,name,type,start,end,attrs={})=>({traceId:r.trace,spanId:id,parentSpanId:parent,name,kind:1,
 startTimeUnixNano:ns(start),endTimeUnixNano:ns(end),attributes:Object.entries({...common,'langfuse.observation.type':type,...attrs})
 .map(([key,v])=>({key,value:attr(v)}))});
 const result={outcome:r.status,rawReward:r.raw,checks:r.checks,diagnosis:r.issue||undefined,requests:r.calls,rateLimits:r.limited,toolErrors:r.errors};
 const spans=[span(root,undefined,r.task,'agent',Date.parse(r.started),Date.parse(r.finished),{
  ...prefix('langfuse.observation.metadata.',fields),'langfuse.observation.input':{task:r.key},'langfuse.observation.output':result,
  'langfuse.trace.input':{task:r.key},'langfuse.trace.output':result,'langfuse.observation.level':r.success?'DEFAULT':r.status==='Failed checks'?'WARNING':'ERROR'})];
 r.steps.forEach((x,i)=>spans.push(span(hash(r.trace+'/step/'+i,16),root,x.name,x.kind,x.start,x.end,{
  ...(x.usage?{'langfuse.observation.model.name':r.model,'langfuse.observation.usage_details':x.usage}:{}),
  'langfuse.observation.level':x.error?'ERROR':'DEFAULT'})));
 if(r.verifier?.finished_at)spans.push(span(hash(r.trace+'/grader',16),root,'Harbor verification','evaluator',Date.parse(r.verifier.started_at),Date.parse(r.verifier.finished_at),{'langfuse.observation.output':result}));
 const res=await api('otel/v1/traces',{resourceSpans:[{resource:{attributes:[{key:'service.name',value:attr('zuse-evals')}]},scopeSpans:[{scope:{name:'zuse.harbor'},spans}]}]});
 assert(!Number(res.partialSuccess?.rejectedSpans));
 const scores={attempt429s:r.limited,attemptRetries:r.retries,attemptWaitSeconds:r.wait,attemptOutcome:r.status};
 if(r.current)Object.assign(scores,{solved:+r.success,outcome:r.status,coverage:+(r.status!=='Verifier error'),agentSeconds:r.seconds,
  tokens:r.tokens,requests:r.calls,tools:r.tools,toolErrors:r.errors,timeout:+(r.status==='Timeout'),...(r.checks?.failed?{failedChecks:r.checks.failed}:{}),
  ...(r.status!=='Verifier error'?{resolved:+r.success}:{})});
 const entries=Object.entries(scores).filter(([,v])=>v!=null);
 for(let i=0;i<entries.length;i+=4)await Promise.all(entries.slice(i,i+4).map(([name,value])=>api('scores',{
  id:hash(r.trace+'/'+name),traceId:r.trace,observationId:root,environment,timestamp:r.finished,name,value,
  dataType:typeof value==='string'?'CATEGORICAL':'NUMERIC'})));
 record(r.trace);
 console.log(r.task,r.phase,spans.length,'observations');
}
for(const row of rows.slice(0,Number(process.argv[2]||rows.length)))await upload(row);
