import {api} from './api.mjs';
import {rows} from './data.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
export const range={fromTimestamp:'2026-12-16T00:00:00Z',toTimestamp:'2026-12-20T00:00:00Z'};
export async function query({view,dimensions,metrics,filters}){
 return (await api('v2/metrics?query='+encodeURIComponent(JSON.stringify({view,dimensions,metrics:metrics.map(({measure,agg})=>({measure,aggregation:agg})),filters,...range})))).data;
}

const links=JSON.parse(readFileSync('.cache/links.json'));
assert.equal(links.length,4);
const endpoints=links.map(l=>'unstable/dashboards/'+new URL(l.url).pathname.split('/').at(-1));
let charts=0;
for(const path of endpoints){
 const board=await api(path);
 const widgets=board.definition.widgets;
 for(const tile of widgets){
  const spec=await api('unstable/dashboard-widgets/'+tile.widgetId);
  const data=await query(spec);
  assert(data.length>0,spec.name);
  charts++;
 }
 console.log(board.name,widgets.length,'charts');
}
assert.equal(charts,30);
const metrics=await query({view:'scores-numeric',dimensions:[{field:'name'}],metrics:[{measure:'count',agg:'count'},{measure:'value',agg:'sum'}],filters:[]});
for(const [name,count,sum] of [['solved',90,73],['coverage',90,88],['attempt429s',92,30],['timeout',90,1],['tokens',90,46552797]]){
 const data=metrics.find(r=>r.name===name);
 assert.equal(data.count_count,count);assert.equal(data.sum_value,sum);
}
const exp=(await api('experiments?fromStartTime='+range.fromTimestamp+'&toStartTime='+range.toTimestamp)).data;
assert.deepEqual(exp.map(e=>e.itemCount).sort((a,b)=>a-b),[2,30,30,30]);
const obs=await query({view:'observations',dimensions:[{field:'type'}],metrics:[{measure:'count',agg:'count'},{measure:'totalTokens',agg:'sum'}],filters:[]});
for(const [kind,count] of [['AGENT',92],['GENERATION',1900],['TOOL',1853],['EVALUATOR',92]])
 assert.equal(obs.find(o=>o.type===kind).count_count,count);
assert.equal(obs.find(o=>o.type==='GENERATION').sum_totalTokens,rows.reduce((a,r)=>a+r.tokens,0));
console.log('Verified four dashboards, 30 charts, 90 selected tasks and 92 attempts.');
