import {chromium} from '../zuse-code/node_modules/playwright/index.mjs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try{
const p=await browser.newPage({viewport:{width:1360,height:960}});
p.setDefaultTimeout(3000);
p.on('pageerror',e=>console.log(e.message));
await p.goto(pathToFileURL('index.html').href);
await p.screenshot({path:'.cache/snapshot.png'});
assert.equal(await p.locator('.cell').count(),90);
await p.fill('#find','7220');await p.locator('#rows button').click();
assert.equal(await p.locator('article').count(),2);
await p.keyboard.press('Escape');await p.click('#clear');await p.selectOption('#outcome','Verifier error');
assert.equal(await p.locator('#rows tr').count(),2);
await p.click('#clear');await p.selectOption('#mode','rerun');assert.equal(await p.locator('.cell').count(),2);
await p.selectOption('#mode','original');await p.selectOption('#outcome','Verifier error');assert.equal(await p.locator('#rows tr').count(),4);
await p.setViewportSize({width:390,height:820});
assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
console.log('Snapshot checks passed.');
}finally{await browser.close()}
