import test from "node:test";
import assert from "node:assert/strict";
import {apply,fresh,view} from "../worker/game.mjs";
import {board,illustratedBoard,illustratedById} from "../worker/board.mjs";
import worker from "../dist/server/index.js";
import {localDb} from "../scripts/local-db.mjs";
test("duas sessões independentes, convite, turno, atualização e retomada",async()=>{
  const env={DB:localDb()},origin="https://war.example.test";
  async function call(path,body,token,originOverride=origin){
    const h={Accept:"application/json",Origin:originOverride};
    if(token)h.Authorization="Bearer "+token;
    if(body!==undefined)h["Content-Type"]="application/json";
    const response=await worker.fetch(new Request(origin+path,{method:body===undefined?"GET":"POST",headers:h,body:body===undefined?undefined:JSON.stringify(body)}),env,{waitUntil(){}});
    return [response.status,response.status===204?null:await response.json()];
  }
  const [created,h]=await call("/api/create",{name:"Filipe"});
  assert.equal(created,201);assert.equal(h.room.phase,"lobby");assert.ok(!JSON.stringify(h.room).includes("proof"));
  const url="/api/room/"+h.room.code;
  assert.equal((await call(url))[0],401);
  const [joined,g]=await call(url+"/join",{name:"Convidado"});
  assert.equal(joined,201);assert.notEqual(g.token,h.token);
  assert.equal((await call(url+"/join",{name:"Convidado"}))[0],409);
  assert.equal((await call(url+"/act",{op:"start",rev:g.room.rev},g.token))[0],403);
  const [observed,{room:before}]=await call(url,undefined,h.token);
  assert.equal(observed,200);assert.equal(before.players.length,2);
  const [started,{room:s}]=await call(url+"/act",{op:"start",rev:before.rev},h.token);
  assert.equal(started,200);assert.equal(Object.keys(s.land).length,42);assert.equal(s.phase,"reinforce");
  const [, {room:peer}]=await call(url,undefined,g.token);
  assert.deepEqual(peer.land,s.land);
  assert.equal((await call(url+"?rev="+peer.rev,undefined,g.token))[0],204);
  const theirs=s.turn===s.me?g:h,mine=s.turn===s.me?h:g;
  const target=Object.keys(s.land).find(t=>s.land[t].owner===s.turn);
  assert.equal((await call(url+"/act",{op:"reinforce",to:target,amount:s.general,rev:s.rev},theirs.token))[0],409);
  const actions=await Promise.all([call(url+"/act",{op:"reinforce",to:target,amount:s.general,rev:s.rev},mine.token),call(url+"/act",{op:"reinforce",to:target,amount:s.general,rev:s.rev},mine.token)]);
  assert.deepEqual(actions.map(x=>x[0]).sort(),[200,409]);
  let [, {room:latest}]=await call(url,undefined,theirs.token);
  assert.equal(latest.land[target].troops,1+s.general);
  for(let z=0;z<6;z++){
    if(!latest.restricted[z])continue;
    const key=board.find(t=>t.z===z).id;
    const [status,placement]=await call(url+"/act",{op:"reinforce",to:key,amount:latest.restricted[z],rev:latest.rev},mine.token);
    assert.equal(status,200);latest=placement.room;
  }
  assert.equal(latest.phase,"setupEnd");
  assert.equal((await call(url+"/act",{op:"attack",from:target,to:"alaska",amount:3,rev:latest.rev},mine.token))[0],400);
  assert.ok(latest.objective);assert.ok(!JSON.stringify(latest).includes('objectives'));
  const [cross]=await call(url+"/act",{op:"end",rev:latest.rev},mine.token,"https://other.test");
  assert.equal(cross,403);
  const [ended,{room:next}]=await call(url+"/act",{op:"end",rev:latest.rev},mine.token);
  assert.equal(ended,200);assert.notEqual(next.turn,s.turn);
  assert.equal((await call(url+"/join",{name:"Outro"}))[0],409);
  assert.equal((await call(url,undefined,theirs.token))[1].room.turn,next.turn);
});
test("dados, empates, ocupação, última conquista e privacidade",()=>{
 const a={id:"a",name:"A",proof:"secret"},b={id:"b",name:"B",proof:"secret2"};
 const s=fresh("ABCDEFGH",a);s.players.push(b);
 apply(s,"a",{op:"start"},()=>0);
 s.phase="attack";s.turn="a";s.round=2;
 const target=board[1], orig=board.find(t=>target.neighbors.includes(t.id));
 for(const t of board)s.land[t.id]={owner:"a",troops:4};
 s.land[target.id]={owner:"b",troops:1};
 apply(s,"a",{op:"attack",from:orig.id,to:target.id,amount:2},()=>3);
 assert.equal(s.lastFight.lossA,1);assert.equal(s.land[target.id].owner,"b");
 const seq=[5,5,0];
 apply(s,"a",{op:"attack",from:orig.id,to:target.id,amount:2},()=>seq.shift());
 assert.equal(s.phase,"occupy");assert.equal(s.land[target.id].troops,1);
 assert.throws(()=>apply(s,"b",{op:"occupy",amount:1}),/Não é a sua vez/);
 assert.throws(()=>apply(s,"a",{op:"position"}),/fase de ataque/);
 assert.throws(()=>apply(s,"a",{op:"occupy",amount:3}),/de 1 a 2/);
 apply(s,"a",{op:"occupy",amount:1});
 assert.equal(s.phase,"done");assert.equal(s.winner,"a");assert.ok(s.land[orig.id].troops>0);
 assert.equal(s.occupation,undefined);
 assert.equal(view(s,"a",1).players[0].proof,undefined);
});
test("mapa clássico completo e simétrico; partidas antigas continuam operando",()=>{
  assert.equal(board.length,42);
  const seen=new Set(), queue=[board[0]];
  while(queue.length){const t=queue.pop();if(seen.has(t.id))continue;
    seen.add(t.id);
    for(const id of t.neighbors){const other=board.find(x=>x.id===id);assert.ok(other?.neighbors.includes(t.id));queue.push(other);}
  }
  assert.equal(seen.size,42);
  assert.ok(board.find(t=>t.id==="alaska").neighbors.includes("vladivostok"));
  assert.ok(board.find(t=>t.id==="brasil").neighbors.includes("argelia"));
  const s=fresh("ABCDEFGH",{id:"a",name:"A"});delete s.mode;s.players.push({id:"b",name:"B"});
  apply(s,"a",{op:"start"},()=>0);assert.equal(Object.keys(s.land).length,16);
  const t=Object.keys(s.land).find(x=>s.land[x].owner===s.turn);
  apply(s,s.turn,{op:"reinforce",to:t,amount:s.reserve},()=>0);assert.equal(s.phase,"attack");
});
test("bônus regional, troca obrigatória, limite de movimento e dados privados",()=>{
  const s=fresh("ABCDEFGH",{id:"a",name:"A"});s.players.push({id:"b",name:"B"});
  apply(s,"a",{op:"start"},()=>0);
  const id=s.turn, other=s.players.find(x=>x.id!==id).id;
  const a=board.find(t=>t.id==="brasil"),b=board.find(t=>t.id==="venezuela"),c=board.find(t=>t.id==="bolivia");
  s.land[a.id]={owner:id,troops:2};s.land[b.id]={owner:id,troops:2};s.land[c.id]={owner:id,troops:2};
  s.objectives[id]={territories:42};s.round=2;s.general=2;s.restricted=[3,0,0,0,0,0];s.reserve=5;
  assert.throws(()=>apply(s,id,{op:"reinforce",to:a.id,amount:3}),/continente/);
  s.hands[id]=["brasil","alaska","vancouver","j1","j2"];
  assert.throws(()=>apply(s,id,{op:"reinforce",to:a.id,amount:1}),/Troque/);
  assert.equal(view(s,other,1).hand.length,0);
  assert.equal(view(s,id,1).hand.length,5);
  apply(s,id,{op:"trade",ids:["brasil","j1","j2"]});
  assert.equal(s.hands[id].length,2);assert.equal(s.reserve,9);assert.equal(s.land[a.id].troops,4);
  s.phase="attack";apply(s,id,{op:"position"});
  apply(s,id,{op:"move",from:a.id,to:b.id,amount:3});
  assert.throws(()=>apply(s,id,{op:"move",from:b.id,to:c.id,amount:2}),/recém-movidos/);
  apply(s,id,{op:"move",from:b.id,to:c.id,amount:1});
  assert.equal(s.phase,"move");
  apply(s,id,{op:"end"},()=>0);assert.notEqual(s.turn,id);
});
test("até seis pessoas com objetivos privados e baralho novo não exposto",()=>{
 const s=fresh("ABCDEFGH",{id:"a",name:"A"});
 for(const id of ["b","c","d","e","f"])s.players.push({id,name:id});
 apply(s,"a",{op:"start"},()=>0);
 const v=view(s,"a",1);
 assert.equal(v.players.length,6);assert.equal(Object.keys(v.land).length,42);
 assert.equal(s.deck.length,44);assert.equal(v.deck,undefined);
 assert.ok(v.objective);assert.equal(v.objectives,undefined);
 assert.equal(Object.values(s.land).filter(t=>t.owner==="a").length,7);
});

test("tabuleiro ilustrado: 42 regiões, conexões simétricas e travessias da referência",()=>{
  const seen=new Set(), queue=[illustratedBoard[0]];
  while(queue.length){
    const t=queue.pop();if(seen.has(t.id))continue;
    seen.add(t.id);
    for(const id of t.neighbors){const other=illustratedById(id);assert.ok(other?.neighbors.includes(t.id));queue.push(other);}
  }
  assert.equal(seen.size,42);
  for(const [a,b] of [["alaska","vladivostok"],["brasil","argelia"],["india","sumatra"],["vietna","borneo"],["china","japao"]]) assert.ok(illustratedById(a).neighbors.includes(b));
  assert.ok(!illustratedById("vietna").neighbors.includes("sumatra"));
  assert.equal(illustratedById("bolivia").name,"Peru");
});
test("na eliminação, conserva a mão e recebe somente cartas necessárias do rival",()=>{
  const s=fresh("ABCDEFGH",{id:"a",name:"A"});s.players.push({id:"b",name:"B"},{id:"c",name:"C"});
  apply(s,"a",{op:"start"},()=>0);
  s.phase="attack";s.turn="a";s.round=2;s.objectives.a={territories:42};
  s.land.alaska={owner:"a",troops:5};
  for(const t of Object.values(s.land))if(t.owner==="b")t.owner="c";
  s.land.vladivostok={owner:"b",troops:1};
  const own=["brasil","j1","alaska","ottawa"], rival=["india","japao","china"];
  s.hands.a=[...own];s.hands.b=[...rival];
  s.deck=["california"];
  const seq=[5,5,0];apply(s,"a",{op:"attack",from:"alaska",to:"vladivostok",amount:2},()=>seq.shift()??0);
  apply(s,"a",{op:"occupy",amount:2});
  assert.equal(s.land.alaska.troops,3);assert.equal(s.land.vladivostok.troops,2);
  assert.deepEqual(s.hands.a.slice(0,4),own);assert.ok(rival.includes(s.hands.a[4]));assert.equal(s.hands.b.length,0);
  apply(s,"a",{op:"position"});apply(s,"a",{op:"end"});
  assert.equal(s.hands.a.length,6);assert.equal(s.hands.a.at(-1),"california");
});
