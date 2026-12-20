import {loadEnvFile} from 'node:process';
loadEnvFile();
const env=process.env;
export const base='http://127.0.0.1:3210';
const authorization='Basic '+Buffer.from(env.LANGFUSE_INIT_PROJECT_PUBLIC_KEY+':'+env.LANGFUSE_INIT_PROJECT_SECRET_KEY).toString('base64');
export async function api(path,body,method=body?'POST':'GET'){
 const res=await fetch(base+'/api/public/'+path,{method,headers:{authorization,'Content-Type':'application/json','x-langfuse-ingestion-version':'4'},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(60000)});
 const msg=await res.text();
 if(!res.ok) throw Error(path.split('?')[0]+' '+res.status+' '+msg.slice(0,550));
 return msg?JSON.parse(msg):{};
}
