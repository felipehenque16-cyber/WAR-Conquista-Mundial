import {fresh,join,apply,view,draw,GameError} from "./game.mjs";
import {assets} from "./assets.mjs";
const ttl=24*60*60*1000;
const alphabet="23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const codePattern=/^[2-9A-HJ-NP-Z]{8}$/;
const tokenPattern=/^[0-9a-f]{64}$/;
const textEncoder=new TextEncoder();
const hex=a=>[...a].map(n=>n.toString(16).padStart(2,"0")).join("");
const id=(len=10)=>hex(crypto.getRandomValues(new Uint8Array(len)));
const hash=async s=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",textEncoder.encode(s))));
const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow"};
const json=(data,status=200)=>Response.json(data,{status,headers});
const error=(message,status)=>{throw new GameError(message,status);};
const now=()=>Date.now();

function normalizeName(name){
  if(typeof name!=="string")error("Digite um apelido.",400);
  const n=name.normalize("NFC").trim().replace(/\s+/g," ");
  if(!/^[\p{L}\p{N} ._-]{2,20}$/u.test(n))error("Use um apelido de 2 a 20 letras ou números.",400);
  return n;
}
async function readBody(req){
  if(!/^application\/json(?:;|$)/i.test(req.headers.get("Content-Type")||""))error("Formato de requisição inválido.",415);
  if(Number(req.headers.get("Content-Length")||0)>2048)error("Solicitação muito grande.",413);
  const reader=req.body?.getReader();
  if(!reader)error("Solicitação vazia.",400);
  const chunks=[];let bytes=0;
  while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>2048){await reader.cancel();error("Solicitação muito grande.",413);}chunks.push(value);}
  const decoder=new TextDecoder();
  const raw=chunks.map(v=>decoder.decode(v,{stream:true})).join("")+decoder.decode();
  try{return JSON.parse(raw);}catch{error("Solicitação inválida.",400);}
}
const prefix=code=>codePattern.test(code||"");
async function mint(name){const token=id(32);return{token,p:{id:id(),name,proof:await hash(token)}};}
function authenticate(s,proof){const p=s.players.find(p=>p.proof===proof);if(!p)error("Seu lugar não foi encontrado. Entre na sala novamente.",401);return p;}
function getToken(req){const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/)?.[1];if(!tokenPattern.test(token||""))error("Entre na sala primeiro.",401);return token;}
const fetchRoom=async(db,code)=>{
  if(!prefix(code))error("Confira o código da sala.",400);
  const row=await db.prepare("SELECT version, state FROM rooms WHERE code = ? AND updated >= ?").bind(code,now()-ttl).first();
  if(!row)error("Sala não encontrada ou expirada.",404);
  return{version:row.version,s:JSON.parse(row.state)};
};
const update=async(db,code,version,s)=>{
  const r=await db.prepare("UPDATE rooms SET version = version + 1, updated = ?, state = ? WHERE code = ? AND version = ?")
    .bind(now(),JSON.stringify(s),code,version).run();
  if(!r.meta.changes)error("A partida acabou de mudar. Tente novamente.",409);
  return version+1;
};
async function handle(req,env,ctx){
  const url=new URL(req.url),path=url.pathname;
  if(req.method==="GET"&&!path.startsWith("/api/")){
    const file=assets[path];
    if(!Array.isArray(file))return new Response("Página não encontrada.",{status:404,headers});
    return new Response(file[1],{headers:{...headers,"Content-Type":file[0],
      "Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'self'"}});
  }
  if(!env.DB)error("O banco de salas não está disponível.",503);
  if(req.method==="POST"&&req.headers.get("Origin")!==url.origin)error("Abra o jogo no endereço original.",403);
  if(path==="/api/create"&&req.method==="POST"){
    const {name}=await readBody(req)??{};
    const {token,p}=await mint(normalizeName(name));
    for(let retry=0;retry<5;retry++){
      const code=Array.from({length:8},()=>alphabet[draw(alphabet.length)]).join("");
      const s=fresh(code,p);
      const write=await env.DB.prepare("INSERT OR IGNORE INTO rooms (code, version, updated, state) VALUES (?, 0, ?, ?)").bind(code,now(),JSON.stringify(s)).run();
      if(write.meta.changes){
        if(ctx?.waitUntil)ctx.waitUntil(env.DB.prepare("DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE updated < ? LIMIT 25)").bind(now()-ttl).run().catch(()=>{}));
        return json({token,room:view(s,p.id,0)},201);
      }
    }
    error("Não consegui abrir uma sala. Tente de novo.",503);
  }
  const parts=path.match(/^\/api\/room\/([A-Z0-9]+)(?:\/(join|act))?$/);
  if(!parts)error("Endereço não encontrado.",404);
  const [,code,action]=parts;
  if(req.method==="POST"&&action==="join"){
    const {name}=await readBody(req)??{};
    const {token,p}=await mint(normalizeName(name));
    const {version,s}=await fetchRoom(env.DB,code);
    join(s,p);
    return json({token,room:view(s,p.id,await update(env.DB,code,version,s))},201);
  }
  const proof=await hash(getToken(req));
  const {version,s}=await fetchRoom(env.DB,code);
  const p=authenticate(s,proof);
  if(req.method==="GET"&&!action){
    if(url.searchParams.get("rev")===String(version))return new Response(null,{status:204,headers});
    return json({room:view(s,p.id,version)});
  }
  if(req.method==="POST"&&action==="act"){
    const a=await readBody(req);
    if(a?.rev!==version)error("O tabuleiro mudou. Confira a jogada e tente de novo.",409);
    apply(s,p.id,a);
    return json({room:view(s,p.id,await update(env.DB,code,version,s))});
  }
  error("Método inválido.",405);
}
export default {async fetch(req,env,ctx){
  try{return await handle(req,env,ctx);}
  catch(e){if(e instanceof GameError)return json({error:e.message},e.status);console.error("request_failed",e?.name);return json({error:"Não consegui abrir a sala. Tente novamente."},500);}
}};
