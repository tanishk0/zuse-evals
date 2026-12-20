import {chromium} from '../zuse-code/node_modules/playwright/index.mjs';
import {base} from './api.mjs';
import {readFileSync} from 'node:fs';
const browser=await chromium.launch({headless:true});
try{
 const p=await browser.newPage({viewport:{width:1460,height:990}});
 await p.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 p.on('pageerror',e=>console.log('UI',e.message.slice(0,140)));
 await p.goto(base+'/auth/sign-in');
 await p.locator('input[name=email]').fill(process.env.LANGFUSE_INIT_USER_EMAIL,{timeout:9000});
 await p.locator('input[type=password]').fill(process.env.LANGFUSE_INIT_USER_PASSWORD);
 await p.locator('input[type=password]').press('Enter');
 await p.waitForTimeout(3500);
 console.log(new URL(p.url()).pathname,(await p.locator('body').innerText()).slice(0,200));
 for(const [i,{url}] of JSON.parse(readFileSync('.cache/links.json')).entries()){
  await p.goto(url);
  await p.waitForTimeout(3300);
  console.log(new URL(p.url()).pathname,(await p.locator('body').innerText()).split('Zuse\nGo to')[0].slice(0,850));
  await p.screenshot({path:'.cache/board'+i+'.png'});
  
 }
}finally{await browser.close()}
