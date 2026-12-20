import {api,base} from './api.mjs';
import {hash} from './data.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
export const range={fromTimestamp:'2026-12-16T00:00:00Z',toTimestamp:'2026-12-20T00:00:00Z'};
export async function query({view,dimensions,metrics,filters}){
 return (await api('v2/metrics?query='+encodeURIComponent(JSON.stringify({view,dimensions,metrics:metrics.map(({measure,agg})=>({measure,aggregation:agg})),filters,...range})))).data;
}

const match=(column,value)=>({column,type:'stringOptions',operator:'any of',value:[value]});
const positive={column:'value',type:'number',operator:'>',value:0};
function tile(name,key,agg='sum',group,chart,extra=[]){
 const categorical=['outcome','attemptOutcome'].includes(key);
 const view=categorical?'scores-categorical':'scores-numeric';
 const chartType=chart??(group?'HORIZONTAL_BAR':'NUMBER');
 const measure=agg==='count'?'count':'value';
 return {name,view,chartType,dimensions:group?[{field:group}]:[],metrics:[{measure,agg}],
 filters:[match('name',key),...extra]};
}
const by='traceName',task='observationName',label='stringValue';
const boards=[
 ['01 · Evaluation overview','One result per task. The two corrected pytest attempts replace the original attempts. Coverage excludes both broken verifiers.',[
 tile('Benchmark tasks','solved','count'),tile('Solved','solved'),tile('Trustworthy verifications','coverage'),
 tile('Tasks solved by benchmark','solved','sum',by),
 tile('Outcomes across 90 tasks','outcome','count',label,'PIE'),
 tile('Tasks with a usable verifier by benchmark','coverage','sum',by),
 tile('Unresolved including verifier issues','solved','count',by,undefined,[{...positive,operator:'=',value:0}])]],
 ['02 · Agent efficiency','Selected attempts only. Input includes cached tokens. The timed-out task has only partial usage. Agent seconds include provider waits.',[
 tile('Median agent time (s)','agentSeconds','p50'),tile('P95 agent time (s)','agentSeconds','p95'),tile('Recorded tokens','tokens'),
 tile('Mean agent seconds per task','agentSeconds','avg',by),
 tile('Mean requests per task including retries','requests','avg',by),
 tile('Mean tokens per task','tokens','avg',by),
 tile('Mean tool calls per task','tools','avg',by),
 tile('Longest tasks in seconds','agentSeconds','sum',task),tile('Highest token totals','tokens','sum',task)]],
 ['03 · Reliability','All attempts including the original two pytest trials. Wait time includes limiter admission and provider cooldowns.',[
 tile('Attempts including reruns','attempt429s','count'),tile('HTTP 429 responses','attempt429s'),tile('HTTP retries','attemptRetries'),
 tile('Rate limits by affected task','attempt429s','sum',task,undefined,[positive]),
 tile('Limiter wait by task in seconds','attemptWaitSeconds','sum',task),
 tile('Attempts that saw 429s','attempt429s','count','environment',undefined,[positive]),
 tile('Outcomes including superseded attempts','attemptOutcome','count',label,'PIE')]],
 ['04 · Failure analysis','Selected attempts only. Tool errors can occur on passing tasks. Broken graders have no failed-check score. A timeout has its own outcome.',[
 tile('Tasks with failed checks','outcome','count',null,null,[match(label,'Failed checks')]),
 tile('Agent timeouts','timeout'),tile('Unusable verifiers','outcome','count',null,null,[match(label,'Verifier error')]),
 tile('Unresolved by cause','outcome','count',label,'PIE',[{...match(label,'Passed'),operator:'none of'}]),
 tile('Verifier errors by task','outcome','count',task,undefined,[match(label,'Verifier error')]),
 tile('Failed checks by task','failedChecks','sum',task),
 tile('Failed tool calls by benchmark','toolErrors','sum',by)]]
];
const endpoint='unstable/dashboards',widgets='unstable/dashboard-widgets';
const existing=(await api(endpoint+'?limit=100')).data, library=(await api(widgets+'?limit=100')).data;
const links=[];
for(const [name,description,tiles] of boards){
 const placements=[];
 for(const [i,spec] of tiles.entries()){
  const values=await query(spec);
  assert(values.length,'Empty chart '+spec.name);
  const widget=library.find(w=>w.name===spec.name)??await api(widgets,spec);
  assert(!widget.invalid);
  console.log(spec.name,values.length===1?JSON.stringify(values[0]):values.length+' groups');
  placements.push({id:hash('tile/'+spec.name,20),type:'widget',widgetId:widget.id,
   x:i<3?i*4:(i-3)%2*6,y:i<3?0:4+Math.floor((i-3)/2)*7,width:i<3?4:6,height:i<3?4:7});
 }
 const dashboard=existing.find(b=>b.name===name)??await api(endpoint,{name,description,definition:{widgets:placements}});
 assert.equal(dashboard.definition.widgets.length,tiles.length);
 links.push({name,url:base+'/project/zuse-evals/dashboards/'+dashboard.id+'?dateRange=1797359400000-1797704999999'});
 console.log(links.at(-1).url);
}
writeFileSync('.cache/links.json',JSON.stringify(links,null,2));
