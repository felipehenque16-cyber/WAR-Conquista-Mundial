import {board,zones,byId} from "/board.mjs";
const $=id=>document.getElementById(id);
const ns="http://www.w3.org/2000/svg";
const codeRE=/^[2-9A-HJ-NP-Z]{8}$/;
const saveKey="war-room-v1";
const phaseLabel={lobby:"Sala de espera",reinforce:"1 · Reforços",attack:"2 · Ataque",move:"3 · Movimentação",done:"Fim de partida"};
let room=null,token="",timer=0,busy=false,refreshing=false,from=null,to=null,noticeTimer=0,netFailed=false,sessionGeneration=0;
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
function pos(t){return [79+t.q*61+t.r*30.5,48+t.r*53];}
function hex(t){
  const [x,y]=pos(t);
  return Array.from({length:6},(_,i)=>{
    const a=(i*60-30)*Math.PI/180;
    return (x+33.25*Math.cos(a)).toFixed(1)+","+(y+33.25*Math.sin(a)).toFixed(1);
  }).join(" ");
}
function player(id){return room?.players.find(p=>p.id===id);}
function slot(id){const i=room?.players.findIndex(p=>p.id===id);return i>=0?i:0;}
function active(){return room&&room.turn===room.me&&!["done","lobby"].includes(room.phase);}
function neighborsFor(t){return from&&byId(from)?.neighbors.includes(t.id);}
function state(id){return room?.land[id];}
function resetSelection(){from=null;to=null;}
function makeMap(svg,isPreview=false){
  svg.replaceChildren(vec("rect",{x:0,y:0,width:440,height:260,rx:15,class:"map-bg"}));
  for(let y=18;y<246;y+=17)svg.append(vec("path",{class:"water",d:"M14 "+y+"h412"}));
  for(const t of board){
    const [x,y]=pos(t), cell=vec("g",{class:"cell z"+t.z,"data-key":t.id});
    cell.append(vec("polygon",{points:hex(t)}));
    const title=vec("title");title.textContent=t.name;cell.append(title);
    const count=vec("text",{x,y:y+3,"text-anchor":"middle",class:"troops"});count.textContent=isPreview?"●":"";
    const code=vec("text",{x,y:y+16,"text-anchor":"middle",class:"cell-code"});code.textContent=String.fromCharCode(65+t.q)+(t.r+1);
    cell.append(count,code);
    if(!isPreview){
      cell.setAttribute("tabindex","0");cell.setAttribute("role","button");
      cell.addEventListener("click",()=>pick(t.id));
      cell.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();pick(t.id);}});
    }
    svg.append(cell);
  }
}
makeMap($("preview"),true);makeMap($("board"));
function renderMap(){
  for(const t of board){
    const tile=state(t.id), node=$("board").querySelector('[data-key="'+t.id+'"]');
    const can=active()&&from!==null&&neighborsFor(t)&&tile&&
      ((room.phase==="attack"&&tile.owner!==room.me)||(room.phase==="move"&&tile.owner===room.me));
    const name=tile?t.name+", "+player(tile.owner)?.name+", "+tile.troops+" tropa(s)":t.name+" · "+zones[t.z].name;
    node.setAttribute("class","cell "+(tile?"p"+slot(tile.owner):"z"+t.z)+(t.id===from||t.id===to?" selected":"")+(can?" possible":""));
    node.setAttribute("aria-label",name);
    node.setAttribute("aria-pressed",String(t.id===from||t.id===to));
    node.querySelector("title").textContent=name;
    node.querySelector(".troops").textContent=tile?tile.troops:"";
  }
  replace("legend",zones.map((z,i)=>{const s=elem("span",undefined,"z"+i);s.append(elem("i"),document.createTextNode(z.name+" (+2)"));return s;}));
}
function renderActions(){
  const act=active(),a=$("action"),next=$("advance"),num=$("amount"),pre=$("amount-wrap"),selection=$("selection");
  $("actions").hidden=!act;
  if(!act)return;
  const phase=room.phase,source=state(from),target=state(to), own=target?.owner===room.me;
  const ready=source?.owner===room.me&&target&&byId(from)?.neighbors.includes(to);
  a.hidden=false;next.hidden=false;pre.hidden=true;
  if(phase==="reinforce"){
    a.textContent="Aplicar reforços";a.disabled=!own||busy;
    pre.hidden=!own;num.max=room.reserve;next.hidden=true;
  }else if(phase==="attack"){
    a.textContent="Rolar dados";a.disabled=!(ready&&!own&&source.troops>1)||busy;
    next.textContent="Encerrar ataques";next.disabled=busy;
  }else{
    a.textContent="Mover e passar vez";a.disabled=!(ready&&own&&source.troops>1)||busy;
    next.textContent="Passar a vez sem mover";next.disabled=busy;
    pre.hidden=a.disabled&&!ready;num.max=Math.max(1,(source?.troops||1)-1);
  }
  $("reset").hidden=!from&&!to;
  if(!pre.hidden)num.value=String(Math.max(1,Math.min(Number(num.value)||1,Number(num.max)||1)));
  selection.textContent=[byId(from)?.name,byId(to)?.name].filter(Boolean).join("  →  ");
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
  $("round").textContent=room.round?"Rodada "+room.round:"16 territórios";
  const activePlayer=player(room.turn),winner=player(room.winner),count=id=>Object.values(room.land).filter(t=>t.owner===id).length;
  $("turn-text").textContent=winner?winner.name+" venceu!":activePlayer?(active()?"Sua vez":"Vez de "+activePlayer.name):room.players.length+" de 4 jogadores";
  const details={lobby:"Os jogadores que entram aparecem aqui.",done:"A partida terminou. Volte ao início para jogar outra.",reinforce:"Selecione um território seu e distribua os "+room.reserve+" reforço(s).",attack:"Selecione um território seu e um vizinho rival. Você pode atacar mais de uma vez.",move:"Mova tropas entre vizinhos seus, ou passe a vez."};
  $("instructions").textContent=active()||["lobby","done"].includes(room.phase)?details[room.phase]:(count(room.me)?"Acompanhe as jogadas no tabuleiro.":"Você ainda pode acompanhar o fim da partida.");
  replace("players",room.players.map((p,i)=>{
    const li=elem("li"),a=elem("span",undefined,"player-chip p"+i);
    a.append(elem("i",undefined,"dot"),document.createTextNode(p.name+(p.id===room.me?" (você)":"")));
    li.append(a,elem("span",room.phase==="lobby"?(p.id===room.host?"Anfitrião":"Pronto"):(count(p.id)+" territ.")));
    return li;
  }));
  replace("log",room.log.length?room.log.slice().reverse().map(message=>elem("li",message)):[elem("li","Nenhuma jogada ainda.")]);
  renderMap();renderActions();
  const duel=room.lastFight;$("battle").hidden=!duel;
  if(duel){
    const lines=[["Ataque",duel.attacker],["Defesa",duel.defender]].map(([name,values])=>{
      const line=elem("div",undefined,"dice-line");line.append(elem("strong",name),...values.map(x=>elem("span",String(x),"die")));return line;
    });
    replace("dice",[...lines,elem("p",duel.conquered?"Território conquistado.":"Baixas: "+duel.lossA+" no ataque, "+duel.lossD+" na defesa.","hint")]);
  }
}
function pick(key){
  if(!active()||busy){if(room?.phase!=="lobby")feedback("O tabuleiro atualiza a cada jogada.");return;}
  const t=state(key),owner=t.owner===room.me;
  $("amount").value="1";
  if(room.phase==="reinforce"){
    if(owner){to=key;from=null;}else feedback("Selecione um território seu.");
  }else if(room.phase==="attack"&&owner||room.phase==="move"&&owner&&(!from||!neighborsFor(byId(key)))){
    if(t.troops<2){feedback("Deixe uma tropa na origem. Escolha um território com pelo menos duas.");return;}
    from=key;to=null;
  }else if(from&&neighborsFor(byId(key))&&(room.phase==="attack"?!owner:owner))to=key;
  else feedback("Selecione uma origem sua e depois um vizinho permitido.");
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
  if(!room||room.phase!==next.phase||room.turn!==next.turn)resetSelection();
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
    setRoom(data.room);
  }catch(e){feedback(e.message||"A jogada não foi confirmada.");}
  finally{busy=false;render();sync();}
}
$("start").onclick=()=>act("start");
$("exit-lobby").onclick=()=>act("leave");
$("leave").onclick=()=>{
  const code=room.code;home(false);$("code").value=code;feedback("Seu lugar fica salvo. Recarregue a página para voltar à mesa.");
};
$("reset").onclick=()=>{resetSelection();render();};
$("advance").onclick=()=>act(room.phase==="attack"?"position":"end");
$("action").onclick=()=>{
  const amount=Number($("amount").value);
  act(room.phase==="reinforce"?"reinforce":room.phase==="attack"?"attack":"move",{from,to,amount});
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
