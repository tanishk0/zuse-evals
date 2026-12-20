import {rows} from './data.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const links=JSON.parse(readFileSync('.cache/links.json'));
const attempts=rows.map(({steps,source,trial,agent,verifier,...r})=>r);
const encoded=JSON.stringify({attempts,links}).replaceAll('<','\\u003c');
writeFileSync('index.html',readFileSync('snapshot.html','utf8').replace('/*DATA*/',()=>encoded));
