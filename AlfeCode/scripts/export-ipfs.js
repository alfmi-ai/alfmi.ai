#!/usr/bin/env node
const fs=require('fs');
const path=require('path');
const os=require('os');
const {spawn}=require('child_process');

const root=path.resolve(__dirname,'..');
const out=path.join(root,'dist-ipfs');
const tempSessionRoot=fs.mkdtempSync(path.join(os.tmpdir(),'alfecode-ipfs-export-'));
const port=Number(process.env.ALFE_EXPORT_PORT||3339);
const apiBase=(process.env.ALFE_IPFS_API_BASE||'https://code-api.alfmi.ai').replace(/\/+$/,'');
const routes=(process.env.ALFE_IPFS_ROUTES||'/,/agent/settings,/repositories').split(',').map(s=>s.trim()).filter(Boolean);
const exportCookie='sessionId=default';

function rm(p){fs.rmSync(p,{recursive:true,force:true});}
function mkdir(p){fs.mkdirSync(p,{recursive:true});}
function copyDir(src,dst){
  if(!fs.existsSync(src))return;
  mkdir(dst);
  for(const entry of fs.readdirSync(src,{withFileTypes:true})){
    const s=path.join(src,entry.name),d=path.join(dst,entry.name);
    if(entry.isDirectory())copyDir(s,d);
    else if(entry.isFile())fs.copyFileSync(s,d);
  }
}
function fileForRoute(route){
  const clean=route.split('?')[0].replace(/^\/+|\/+$/g,'');
  if(!clean)return path.join(out,'index.html');
  return path.join(out,clean,'index.html');
}
function injectRuntime(html){
  const runtime=`<script>window.ALFE_API_BASE=${JSON.stringify(apiBase)};</script><script src="/JS/ipfs-runtime.js"></script>`;
  if(html.includes('/JS/ipfs-runtime.js'))return html;
  if(html.includes('</head>'))return html.replace('</head>',`${runtime}</head>`);
  return runtime+html;
}
async function waitForServer(){
  const url=`http://127.0.0.1:${port}/`;
  for(let i=0;i<80;i++){
    try{
      const r=await fetch(url,{headers:{cookie:exportCookie}});
      if(r.status<500)return;
    }catch(e){}
    await new Promise(r=>setTimeout(r,250));
  }
  throw new Error('Timed out waiting for local AlfeCode export server.');
}
async function fetchRoute(route){
  const url=`http://127.0.0.1:${port}${route}`;
  const res=await fetch(url,{headers:{'x-alfe-ipfs-export':'true',cookie:exportCookie}});
  if(!res.ok)throw new Error(`${route} returned ${res.status}`);
  const html=injectRuntime(await res.text());
  const file=fileForRoute(route);
  mkdir(path.dirname(file));
  fs.writeFileSync(file,html);
  console.log(`exported ${route} -> ${path.relative(root,file)}`);
}
(async()=>{
  rm(out);mkdir(out);
  copyDir(path.join(root,'public'),out);
  const env={...process.env,ENABLE_HTTPS:'false',ENABLE_HTTP_TO_HTTPS_REDIRECT:'false',SERVER_PORT:String(port),ALFECODE_IPFS_EXPORT:'true',ALFECODE_REQUIRE_RDS:'false',SESSION_GIT_BASE_PATH:tempSessionRoot};
  const child=spawn(process.execPath,['executable/server_webserver.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',d=>process.stdout.write(`[server] ${d}`));
  child.stderr.on('data',d=>process.stderr.write(`[server] ${d}`));
  try{
    await waitForServer();
    for(const route of routes){
      try{await fetchRoute(route);}
      catch(e){console.warn(`skip ${route}: ${e.message}`);}
    }
    fs.writeFileSync(path.join(out,'_headers'),`/*\n  X-Content-Type-Options: nosniff\n`);
    fs.writeFileSync(path.join(out,'IPFS_DEPLOY.json'),JSON.stringify({app:'AlfeCode',apiBase,routes,createdAt:new Date().toISOString()},null,2));
  }finally{
    child.kill('SIGTERM');
    rm(tempSessionRoot);
  }
})();
