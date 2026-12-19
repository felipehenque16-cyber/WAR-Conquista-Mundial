import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
const routes=[['/','index.html','text/html; charset=utf-8'],['/board.css','board.css','text/css; charset=utf-8'],['/play.mjs','play.mjs','text/javascript; charset=utf-8']];
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
const assets={};for(const [route,file,mime] of routes)assets[route]=[mime,await readFile('web/'+file,'utf8')];
const atlas=await readFile('worker/atlas.mjs','utf8');
assets['/atlas.mjs']=['text/javascript; charset=utf-8',atlas];
const board=await readFile('worker/board.mjs','utf8');
assets['/board.mjs']=['text/javascript; charset=utf-8',board];
const game=await readFile('worker/game.mjs','utf8'), entry=await readFile('worker/index.mjs','utf8');
const local=s=>s.replace(/^import .*\n/gm,'').replace(/^export /gm,'');
await writeFile('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+local(atlas)+'\n'+local(board)+'\n'+local(game)+'\n'+entry.replace(/^import .*\n/gm,''));
try{await cp('.openai/hosting.json','dist/.openai/hosting.json');}catch(e){if(e.code!=='ENOENT')throw e;}
await cp('drizzle','dist/.openai/drizzle',{recursive:true});
