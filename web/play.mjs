import {board,zones,byId,legacyBoard,legacyZones,coastlines,oceanLinks,illustratedBoard,illustratedZones,illustratedById} from "/board.mjs";
import {territoryArtwork,routeArtwork} from "/atlas.mjs";
const $=id=>document.getElementById(id);
const ns="http://www.w3.org/2000/svg";
const codeRE=/^[2-9A-HJ-NP-Z]{8}$/;
const saveKey="war-room-v1";
const phaseLabel={lobby:"Sala de espera",reinforce:"1 · Reforços",attack:"2 · Ataque",occupy:"Ocupar conquista",move:"3 · Movimentação",setupEnd:"Fim da preparação",done:"Fim de partida"};
let currentMap=null, tradePicked=[], room=null,token="",timer=0,busy=false,refreshing=false,from=null,to=null,noticeTimer=0,netFailed=false,sessionGeneration=0;
const params=new URLSearchParams(location.search);
const inviteCode=(params.get("sala")||"").toUpperCase();
if(codeRE.test(inviteCode))$("code").value=inviteCode;
function feedback(text){
  clearTimeout(noticeTimer);$("feedback").textContent=text;$("feedback").hidden=!text;
  if(text)noticeTimer=setTimeout(()=>$("feedback").hidden=true,6500);
}
function getSaved(){try{return JSON.parse(localStorage.getItem(saveKey));}catch{return null;}}
function save(){try{if(token&&room)localStorage.setItem(saveKey,JSON.stringify({token,code:room.code}));else localStorage.removeItem(saveKey);}catch{}}
function elem(tag,text,cl){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cl)e.className=cl;return e;}
function vec(tag,attrs={}){const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));return e;}
function replace(id,values){$(id).replaceChildren(...values);}
const isClassic=()=>!room||room.mode==="classic";
const isIllustrated=()=>!room||room.ruleset==="illustrated";
const getArea=id=>isIllustrated()?illustratedById(id):byId(id,isClassic());
const mapBoard=()=>isIllustrated()?illustratedBoard:isClassic()?board:legacyBoard;
const mapZones=()=>isIllustrated()?illustratedZones:isClassic()?zones:legacyZones;
const pos=t=>[t.x,t.y];
function hex(t){
  const [x,y]=pos(t);
  return Array.from({length:6},(_,i)=>{
    const a=(i*60-30)*Math.PI/180;
    return (x+62*Math.cos(a)).toFixed(1)+","+(y+62*Math.sin(a)).toFixed(1);
  }).join(" ");
}
function player(id){return room?.players.find(p=>p.id===id);}
function slot(id){const i=room?.players.findIndex(p=>p.id===id);return i>=0?i:0;}
function active(){return room&&room.turn===room.me&&!["done","lobby"].includes(room.phase);}
function neighborsFor(t){return from&&getArea(from)?.neighbors.includes(t.id);}
function state(id){return room?.land[id];}
function resetSelection(){from=null;to=null;}
function arc(a,b){
  const [x,y]=pos(a),[xx,yy]=pos(b);
  const strength=Math.min(32,Math.hypot(xx-x,yy-y)/7);
  return "M"+x+" "+y+" Q"+((x+xx)/2)+" "+((y+yy)/2-strength)+" "+xx+" "+yy;
}
function bindTerritory(cell,t,preview){
  if(preview)return;
  cell.setAttribute("tabindex","0");cell.setAttribute("role","button");
  cell.addEventListener("click",()=>pick(t.id));
  cell.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();pick(t.id);}});
}
function vectorTitle(text){const t=vec("title");t.textContent=text;return t;}
const artZone=[
 [427,249,"AMÉRICA DO NORTE"],[325,785,"AMÉRICA DO SUL"],[700,286,"EUROPA"],
 [663,718,"ÁFRICA"],[980,189,"ÁSIA"],[1105,856,"OCEANIA"]
];
function illustratedMap(svg,preview){
  svg.classList.add("world-map");svg.setAttribute("viewBox","25 95 1450 930");
  const defs=vec("defs");
  const grad=vec("radialGradient",{id:svg.id+"-water",cx:"42%",cy:"30%",r:"82%"});
  grad.append(vec("stop",{offset:"0%","stop-color":"#235477"}),vec("stop",{offset:"100%","stop-color":"#071d37"}));defs.append(grad);
  svg.replaceChildren(defs,vec("rect",{x:25,y:95,width:1450,height:930,rx:16,fill:"url(#"+svg.id+"-water)"}));
  for(let y=180;y<1025;y+=105)svg.append(vec("path",{class:"atlas-grid",d:"M25 "+y+" Q750 "+(y-105)+" 1475 "+y}));
  for(let x=140;x<1460;x+=140)svg.append(vec("path",{class:"atlas-grid",d:"M"+x+" 96 Q"+(750+(x-750)*.74)+" 530 "+x+" 1024"}));
  for(const [x,y,name] of [[190,705,"PACÍFICO"],[624,843,"ATLÂNTICO"],[992,713,"ÍNDICO"],[1375,665,"PACÍFICO"]]){
    const t=vec("text",{x,y,class:"world-ocean-name","text-anchor":"middle"});t.textContent=name;svg.append(t);
  }
  for(const t of illustratedBoard){
    const cell=vec("g",{class:"cell z"+t.z,"data-key":t.id,"aria-label":t.name});
    const path=vec("path",{class:"world-region",d:territoryArtwork[t.id][2]});
    cell.append(path,vectorTitle(t.name));bindTerritory(cell,t,preview);svg.append(cell);
  }
  for(const [a,b,d] of routeArtwork){
    svg.append(vec("path",{class:"world-link",d}));
  }
  svg.append(vec("g",{class:"active-routes","aria-hidden":"true"}));
  for(const [x,y,name] of artZone){
    const t=vec("text",{x,y,class:"world-continent","text-anchor":"middle"});t.textContent=name;svg.append(t);
  }
  for(const t of illustratedBoard){
    const {x,y}=t;
    const cell=svg.querySelector('[data-key="'+t.id+'"]');
    const g=vec("g",{class:"world-tile-label z"+t.z,"data-label":t.id});
    g.setAttribute("aria-hidden","true");
    const name=vec("text",{x,y,"text-anchor":"middle",class:"world-territory-name"});name.textContent=t.name;
    const disk=vec("circle",{cx:x,cy:y+19,r:12,class:"world-token"});
    const score=vec("text",{x,y:y+24,"text-anchor":"middle",class:"atlas-score"});
    g.append(name,disk,score);svg.append(g);
  }
}
function makeMap(svg,isPreview=false,isAtlas=true){
  svg.classList.remove("world-map");svg.setAttribute("viewBox","0 0 950 490");
  svg.replaceChildren(vec("rect",{x:0,y:0,width:950,height:490,rx:16,class:"atlas-ocean"}));
  for(let y=38;y<480;y+=46)svg.append(vec("path",{class:"atlas-grid",d:"M14 "+y+"h922"}));
  for(let x=55;x<930;x+=78)svg.append(vec("path",{class:"atlas-grid",d:"M"+x+" 18v451"}));
  if(isAtlas){
    for(const [z,d] of coastlines)svg.append(vec("path",{class:"atlas-land z"+z,d}));
    for(const [x,y,name] of [[105,355,"PACÍFICO"],[341,358,"ATLÂNTICO"],[598,394,"ÍNDICO"],[871,271,"PACÍFICO"]]){
      const text=vec("text",{x,y,class:"atlas-label","text-anchor":"middle"});text.textContent=name;svg.append(text);
    }
    for(const [a,b] of oceanLinks){
      const d=b==="vladivostok"&&a==="alaska"?"M70 125Q45 110 9 116 M849 115Q899 95 944 108":arc(byId(a),byId(b));
      svg.append(vec("path",{class:"atlas-link",d}));
    }
    const routes=vec("g",{class:"active-routes","aria-hidden":"true"});svg.append(routes);
  }
  for(const t of (isAtlas?board:legacyBoard)){
    const [x,y]=pos(t),cell=vec("g",{class:"cell z"+t.z,"data-key":t.id});
    cell.append(isAtlas?vec("circle",{cx:x,cy:y,r:isPreview?8:13}):vec("polygon",{points:hex(t)}));
    const title=vec("title");title.textContent=t.name;cell.append(title);
    const score=vec("text",{x,y:y+4,"text-anchor":"middle",class:isAtlas?"atlas-score":"troops"});
    score.textContent=isPreview?"":"";
    const code=vec("text",{x,y:y+(isAtlas?26:22),"text-anchor":"middle",class:isAtlas?"atlas-tag":"cell-code"});code.textContent=t.tag;
    cell.append(score,code);
    if(!isPreview){
      cell.setAttribute("tabindex","0");cell.setAttribute("role","button");
      cell.addEventListener("click",()=>pick(t.id));
      cell.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();pick(t.id);}});
    }
    svg.append(cell);
  }
}
illustratedMap($("preview"),true);
function renderMap(){
  const boardEl=$("board"), mode=isIllustrated()?"illustrated":isClassic()?"classic":"legacy";
  if(currentMap!==mode){
    currentMap=mode;
    if(isIllustrated())illustratedMap(boardEl,false);
    else makeMap(boardEl,false,isClassic());
  }
  const group=boardEl.querySelector(".active-routes"), focus=getArea(from||to);
  if(group){
    group.replaceChildren(...(focus?focus.neighbors.map(b=>{
      const sea=isIllustrated()&&routeArtwork.find(([a,k])=>[a,k].includes(focus.id)&&[a,k].includes(b));
      if(!sea&&[focus.id,b].includes("alaska")&&[focus.id,b].includes("vladivostok"))return null;
      return vec("path",{class:"atlas-link highlight",d:sea?sea[2]:arc(focus,getArea(b))});
    }).filter(Boolean):[]));
  }
  const selected=$("territory").value;
  const options=[new Option("Escolha no mapa ou na lista","")];
  for(const t of mapBoard()){
    const tile=state(t.id), node=boardEl.querySelector('[data-key="'+t.id+'"]');
    const can=active()&&from!==null&&neighborsFor(t)&&tile&&((room.phase==="attack"&&tile.owner!==room.me)||(room.phase==="move"&&tile.owner===room.me));
    const name=t.name+" · "+(tile?player(tile.owner)?.name+" · "+tile.troops+" exérc.":mapZones()[t.z].name);
    node.setAttribute("class","cell "+(tile?"p"+slot(tile.owner):"z"+t.z)+(t.id===from||t.id===to?" selected":"")+(can?" possible":""));
    node.setAttribute("aria-label",name);node.setAttribute("aria-pressed",String(t.id===from||t.id===to));
    node.querySelector("title").textContent=name;
    if(isIllustrated()){
      const label=boardEl.querySelector('[data-label="'+t.id+'"]');
      label.setAttribute("class","world-tile-label "+(tile?"p"+slot(tile.owner)+" has-owner":"z"+t.z));
      label.querySelector(".atlas-score").textContent=tile?tile.troops:"";
    }else node.querySelector(".atlas-score,.troops").textContent=tile?tile.troops:"";
    options.push(new Option(name,t.id));
  }
  $("territory").replaceChildren(...options);
  $("territory").value=selected;
  replace("legend",mapZones().map((z,i)=>{const s=elem("span",undefined,"z"+i);if(isIllustrated())s.style.setProperty("--shade",z.color);s.append(elem("i"),document.createTextNode(z.name+" (+"+z.bonus+")"));return s;}));
}
function renderPrivate(){
  const panel=$("private-panel"),hand=room.hand||[];
  panel.hidden=!room.objective;
  if(panel.hidden)return;
  $("objective").textContent=room.objective;
  $("hand-count").textContent="("+hand.length+")";
  $("trade-hint").textContent=active()&&room.phase==="reinforce"
    ?(hand.length>=5?"Troca obrigatória. ":"")+"Próxima troca: +"+room.nextTrade+"."
    :"As trocas são feitas no começo do seu turno.";
  tradePicked=tradePicked.filter(id=>hand.some(card=>card.id===id));
  const picks=hand.map(card=>{
    const label=elem("label"), input=elem("input");
    input.type="checkbox";input.checked=tradePicked.includes(card.id);
    input.disabled=busy||!active()||room.phase!=="reinforce";
    input.addEventListener("change",()=>{
      tradePicked=input.checked?[...tradePicked,card.id]:tradePicked.filter(id=>id!==card.id);
      $("trade").disabled=tradePicked.length!==3;
    });
    label.append(input,document.createTextNode(card.name+" · "+card.symbol));return label;
  });
  replace("hand",picks.length?picks:[elem("p","Sem cartas na mão.","hint")]);
  $("trade").disabled=busy||!active()||room.phase!=="reinforce"||tradePicked.length!==3;
}
function renderActions(){
  const act=active(),a=$("action"),next=$("advance"),num=$("amount"),pre=$("amount-wrap"),selection=$("selection");
  $("actions").hidden=!act;
  if(!act)return;
  const phase=room.phase,source=state(from),target=state(to),own=target?.owner===room.me;
  const ready=source?.owner===room.me&&target&&getArea(from)?.neighbors.includes(to);
  a.hidden=false;next.hidden=false;pre.hidden=true;$("amount-caption").textContent="Quantidade";
  if(phase==="reinforce"){
    a.textContent="Aplicar reforços";
    const budget=isClassic()&&getArea(to)?room.general+room.restricted[getArea(to).z]:room.reserve;
    a.disabled=!own||busy||budget<1||(room.hand?.length||0)>=5;
    pre.hidden=!own||budget<1;num.max=Math.max(1,budget);next.hidden=true;
  }else if(phase==="attack"){
    a.textContent="Rolar dados";a.disabled=!(ready&&!own&&source.troops>1)||busy;
    next.textContent="Encerrar ataques";next.disabled=busy;
    pre.hidden=!isClassic()||!ready;num.max=Math.max(1,Math.min(3,(source?.troops||1)-1));$("amount-caption").textContent="Dados de ataque";
  }else if(phase==="occupy"){
    a.textContent="Confirmar ocupação";a.disabled=busy;
    next.hidden=true;pre.hidden=false;num.max=room.occupation.max;
    $("amount-caption").textContent="Exércitos no território conquistado";
  }else if(phase==="setupEnd"){
    a.hidden=true;next.textContent="Passar a vez";next.disabled=busy;
  }else{
    a.textContent=isClassic()?"Deslocar exércitos":"Mover e passar vez";
    const budget=Math.min((source?.troops||1)-1,isClassic()?room.moveBudget?.[from]||0:Infinity);
    a.disabled=!(ready&&own&&budget>0)||busy;
    next.textContent=isClassic()?"Encerrar turno":"Passar a vez sem mover";next.disabled=busy;
    pre.hidden=!ready||budget<1;num.max=Math.max(1,budget);
  }
  $("reset").hidden=!from&&!to;
  if(!pre.hidden)num.value=String(Math.max(1,Math.min(Number(num.value)||1,Number(num.max)||1)));
  selection.textContent=phase==="occupy"
    ? "Ocupe "+getArea(room.occupation.to).name+" com 1 a "+room.occupation.max+" exércitos."
    : [getArea(from)?.name,getArea(to)?.name].filter(Boolean).join("  →  ");
}
function render(){
  if(!room)return;
  $("home").hidden=true;$("game").hidden=false;
  $("room-code").textContent=room.code;
  $("lobby").hidden=room.phase!=="lobby";$("phase").textContent=phaseLabel[room.phase];
  $("leave").disabled=busy;$("invite").disabled=busy;$("exit-lobby").disabled=busy;
  const ownHost=room.host===room.me;
  $("start").hidden=!ownHost;
  $("start").disabled=busy||room.players.length<2;
  $("start-hint").textContent=ownHost&&room.players.length<2?"Falta pelo menos mais uma pessoa.":ownHost?"Vocês já podem começar.":"A pessoa que criou a sala começa a partida.";
  $("round").textContent=room.round?"Rodada "+room.round:mapBoard().length+" territórios";
  const activePlayer=player(room.turn),winner=player(room.winner),count=id=>Object.values(room.land).filter(t=>t.owner===id).length;
  $("turn-text").textContent=winner?winner.name+" venceu!":activePlayer?(active()?"Sua vez":"Vez de "+activePlayer.name):room.players.length+" de "+(isClassic()?6:4)+" jogadores";
  const details={lobby:"Os jogadores que entram aparecem aqui.",done:room.winnerObjective||"A partida terminou. Volte ao início para jogar outra.",reinforce:(isClassic()&&room.round===1?"Primeira rodada: só reforços. ":"")+"Distribua "+room.reserve+" reforço(s).",setupEnd:"Seus reforços foram colocados. Passe a vez para preparar o próximo jogador.",attack:"Selecione um território seu e um vizinho rival. Você pode atacar mais de uma vez.",occupy:"Escolha quantos exércitos avançam antes de continuar os ataques.",move:"Mova tropas entre vizinhos seus, ou passe a vez."};
  $("instructions").textContent=active()||["lobby","done"].includes(room.phase)?details[room.phase]:(count(room.me)?"Acompanhe as jogadas no tabuleiro.":"Você ainda pode acompanhar o fim da partida.");
  replace("players",room.players.map((p,i)=>{
    const li=elem("li"),a=elem("span",undefined,"player-chip p"+i);
    a.append(elem("i",undefined,"dot"),document.createTextNode(p.name+(p.id===room.me?" (você)":"")));
    li.append(a,elem("span",room.phase==="lobby"?(p.id===room.host?"Anfitrião":"Pronto"):(count(p.id)+" territ.")));
    return li;
  }));
  replace("log",room.log.length?room.log.slice().reverse().map(message=>elem("li",message)):[elem("li","Nenhuma jogada ainda.")]);
  renderMap();renderActions();renderPrivate();
  const duel=room.lastFight;$("battle").hidden=!duel;
  if(duel){
    const lines=[["Ataque",duel.attacker],["Defesa",duel.defender]].map(([name,values])=>{
      const line=elem("div",undefined,"dice-line");line.append(elem("strong",name),...values.map(x=>elem("span",String(x),"die")));return line;
    });
    replace("dice",[...lines,elem("p",duel.conquered?"Território conquistado.":"Baixas: "+duel.lossA+" no ataque, "+duel.lossD+" na defesa.","hint")]);
  }
}
function pick(key){
  if(!active()||busy||["setupEnd","occupy"].includes(room.phase)){const t=getArea(key);if(t)feedback(t.name+" · "+mapZones()[t.z].name);return;}
  const t=state(key),owner=t.owner===room.me;
  $("amount").value="1";
  if(room.phase==="reinforce"){
    if(owner){to=key;from=null;}else feedback("Selecione um território seu.");
  }else if((room.phase==="attack"&&owner)||(room.phase==="move"&&owner&&(!from||!neighborsFor(getArea(key))))){
    if(t.troops<2){feedback("Deixe uma tropa na origem. Escolha um território com pelo menos duas.");return;}
    from=key;to=null;
  }else if(from&&neighborsFor(getArea(key))&&(room.phase==="attack"?!owner:owner))to=key;
  else feedback("Selecione uma origem sua e depois um vizinho permitido.");
  if(room.phase==="attack"&&to)$("amount").value=String(Math.min(3,state(from).troops-1));
  renderMap();renderActions();
}
async function api(path,data,auth=token){
  const h=new Headers({Accept:"application/json"});
  if(auth)h.set("Authorization","Bearer "+auth);
  if(data!==undefined)h.set("Content-Type","application/json");
  const r=await fetch(path,{method:data===undefined?"GET":"POST",headers:h,body:data===undefined?undefined:JSON.stringify(data),cache:"no-store",signal:AbortSignal.timeout(10000)});
  if(r.status===204)return null;
  const result=await r.json();
  if(!r.ok)throw Object.assign(new Error(result.error||"Não consegui conectar à sala."),{status:r.status});
  return result;
}
function base(code){return "/api/room/"+code;}
function setRoom(next,announce=false){
  if(!room||room.phase!==next.phase||room.turn!==next.turn){resetSelection();tradePicked=[];}
  room=next;save();render();
  if(announce)$("game-title").focus();
}
async function sync(){
  if(!room||busy||refreshing||document.hidden)return;
  refreshing=true;
  const code=room.code, generation=sessionGeneration;
  try{
    const next=await api(base(code)+"?rev="+room.rev);
    if(generation===sessionGeneration&&next&&next.room.rev>room.rev)setRoom(next.room);
    if(netFailed&&generation===sessionGeneration){netFailed=false;feedback("Conexão restabelecida.");}
  }catch(e){
    if(generation!==sessionGeneration)return;
    if([401,404].includes(e.status)){home(true);feedback(e.message);}
    else if(!netFailed){netFailed=true;feedback("Conexão instável. Tentando sincronizar de novo.");}
  }finally{refreshing=false;}
}
function connect(data){
  sessionGeneration++;token=data.token;
  clearInterval(timer);setRoom(data.room,true);
  timer=setInterval(sync,2600);
  const u=new URL(location.href);u.searchParams.set("sala",room.code);history.replaceState(null,"",u);
}
function home(clear=false){
  sessionGeneration++;clearInterval(timer);timer=0;room=null;token="";netFailed=false;
  if(clear){save();const u=new URL(location.href);u.searchParams.delete("sala");history.replaceState(null,"",u);}
  $("game").hidden=true;$("home").hidden=false;$("name").focus();
}
$("entrance").addEventListener("submit",async e=>{
  e.preventDefault();
  if(busy)return;
  const create=e.submitter?.value==="create",name=$("name").value.trim(),code=$("code").value.trim().toUpperCase();
  if(name.length<2){feedback("Preencha um apelido.");$("name").focus();return;}
  if(!create&&!codeRE.test(code)){feedback("Confira o código de 8 caracteres.");$("code").focus();return;}
  const buttons=$("entrance").querySelectorAll("button");buttons.forEach(x=>x.disabled=true);busy=true;
  try{connect(await api(create?"/api/create":base(code)+"/join",{name},""));}
  catch(err){feedback(err.message||"O jogo está indisponível agora.");}
  finally{busy=false;buttons.forEach(x=>x.disabled=false);render();}
});
async function act(op,extra={}){
  if(!room||busy)return;
  busy=true;render();
  try{
    const data=await api(base(room.code)+"/act",{op,rev:room.rev,...extra});
    if(op==="leave"){home(true);return;}
    if(op==="attack"&&data.room.land[to]?.owner===room.me)resetSelection();
    if(op==="trade")tradePicked=[];
    setRoom(data.room);
  }catch(e){feedback(e.message||"A jogada não foi confirmada.");}
  finally{busy=false;render();sync();}
}
$("territory").onchange=()=>{if($("territory").value)pick($("territory").value);$("territory").value="";};
$("zoom").onclick=()=>{
  const zoom=$("map-scroll").classList.toggle("zoom");
  $("zoom").textContent=zoom?"Ajustar mapa":"Ampliar mapa";$("zoom").setAttribute("aria-pressed",String(zoom));
};
$("open-rules").onclick=()=>$("rules").showModal();
$("close-rules").onclick=()=>$("rules").close();
$("trade").onclick=()=>act("trade",{ids:tradePicked});
$("start").onclick=()=>act("start");
$("exit-lobby").onclick=()=>act("leave");
$("leave").onclick=()=>{
  const code=room.code;home(false);$("code").value=code;feedback("Seu lugar fica salvo. Recarregue a página para voltar à mesa.");
};
$("reset").onclick=()=>{resetSelection();render();};
$("advance").onclick=()=>act(room.phase==="attack"?"position":"end");
$("action").onclick=()=>{
  const amount=Number($("amount").value);
  act(room.phase==="reinforce"?"reinforce":room.phase==="attack"?"attack":room.phase==="occupy"?"occupy":"move",{from,to,amount});
};
$("invite").onclick=async()=>{
  const u=new URL("/",location.href);u.searchParams.set("sala",room.code);
  try{await navigator.clipboard.writeText(u.href);feedback("Convite copiado. Mande para os amigos.");}
  catch{feedback("Compartilhe o endereço da página e o código "+room.code+".");}
};
document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync();});
window.addEventListener("online",sync);
const old=getSaved();
if(old?.token&&codeRE.test(old.code)&&(!inviteCode||inviteCode===old.code)){
  api(base(old.code),undefined,old.token).then(data=>connect({token:old.token,room:data.room})).catch(e=>{
    if([401,404].includes(e.status)){save();feedback("A mesa anterior não está mais disponível.");}
  });
}
