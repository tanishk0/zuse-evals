// Live scores are separate from the date-pinned baseline dashboards.
import {api, base} from './api.mjs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const choices=(column,value)=>({column,type:'stringOptions',operator:'any of',value:[value]});
const specs=[
 ['Live · Graded attempts','solved','count'],
 ['Live · Baseline solves on matched tasks','pairedBaselineSolved','sum'],
 ['Live · Current solves on matched tasks','pairedCurrentSolved','sum'],
 ['Live · Change from baseline','change','count','stringValue'],
 ['Live · Task outcomes','outcome','count','stringValue'],
 ['Live · Mean token change per task','tokensDelta','avg','traceName'],
 ['Live · Mean agent time change (s)','agentSecondsDelta','avg','traceName'],
 ['Live · Mean request change per task','requestsDelta','avg','traceName'],
 ['Live · HTTP 429 responses','attempt429s','sum','traceName'],
 ['Live · Newly solved tasks','change','count','observationName','Newly solved'],
 ['Live · Regressions','change','count','observationName','Regressed']
];
const path='unstable/dashboards', widgetPath='unstable/dashboard-widgets';
const name='05 · Live vs baseline';
const existing=(await api(path+'?limit=100')).data.find(x=>x.name===name);
const library=(await api(widgetPath+'?limit=100')).data;
const widgets=[];
for(const [i,[title,score,agg,dimension,value]] of specs.entries()){
 const spec={name:title,view:['outcome','change'].includes(score)?'scores-categorical':'scores-numeric',
  chartType:dimension?'HORIZONTAL_BAR':'NUMBER',dimensions:dimension?[{field:dimension}]:[],
  metrics:[{measure:agg==='count'?'count':'value',agg}],
  filters:[choices('name',score),choices('environment','zuse-live'),...(value?[choices('stringValue',value)]:[])]};
 const query={...spec,metrics:spec.metrics.map(({measure,agg})=>({measure,aggregation:agg})),fromTimestamp:new Date(Date.now()-86400000).toISOString(),toTimestamp:new Date().toISOString()};
 delete query.name;delete query.chartType;
 await api('v2/metrics?query='+encodeURIComponent(JSON.stringify(query)));
 const widget=library.find(w=>w.name===title)??await api(widgetPath,spec);
 assert(!widget.invalid);
 widgets.push({id:randomUUID(),type:'widget',widgetId:widget.id,x:i<3?i*4:(i-3)%2*6,
  y:i<3?0:4+Math.floor((i-3)/2)*7,width:i<3?4:6,height:i<3?4:7});
}
const board=existing??await api(path,{name,description:'Finished live attempts in the selected time window. Filter to a run before comparing. Deltas are current minus baseline on matching tasks with usable grades.',definition:{widgets}});
assert.equal(board.definition.widgets.length,specs.length);
console.log(base+'/project/zuse-evals/dashboards/'+board.id+'?dateRange=7d');
