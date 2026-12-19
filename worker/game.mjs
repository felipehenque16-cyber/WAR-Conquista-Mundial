import {board,zones,byId,maxPlayers,legacyBoard,legacyZones,illustratedBoard,illustratedById} from "./board.mjs";

export class GameError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const rule=(ok,message,status)=>{if(!ok)throw new GameError(message,status);};
const classic=s=>s.mode==="classic";
const illustrated=s=>classic(s)&&s.ruleset==="illustrated";
const boardFor=s=>illustrated(s)?illustratedBoard:classic(s)?board:legacyBoard;
const zonesFor=s=>classic(s)?zones:legacyZones;
const area=(s,id)=>illustrated(s)?illustratedById(id):byId(id,classic(s));
const player=(s,id)=>s.players.find(p=>p.id===id);
const owned=(s,id)=>Object.values(s.land).filter(t=>t.owner===id).length;
const ownsRegion=(s,id,z)=>boardFor(s).filter(t=>t.z===z).every(t=>s.land[t.id]?.owner===id);
const note=(s,message)=>{s.log.push(message);if(s.log.length>16)s.log.shift();};
const objectiveTemplates=[
 {regions:[2,5],extra:true},{regions:[4,1]},{regions:[2,1],extra:true},
 {territories:18,troops:2},{regions:[4,3]},{regions:[0,3]},{territories:24},{regions:[0,5]}
];
const symbols=["círculo","triângulo","quadrado"];
const tradeValues=[4,6,8,10,12,15,20];
const cardMap=new Map(board.map((t,i)=>[t.id,{id:t.id,name:t.name,symbol:symbols[i%3]}]));
for(const id of ["j1","j2"])cardMap.set(id,{id,name:"Curinga",symbol:"curinga"});
export function draw(max){
  const b=new Uint32Array(1), ceiling=Math.floor(4294967296/max)*max;
  do{crypto.getRandomValues(b);}while(b[0]>=ceiling);return b[0]%max;
}
export function fresh(code,p){return{code,mode:"classic",ruleset:"illustrated",host:p.id,players:[p],phase:"lobby",turn:null,round:0,reserve:0,land:{},winner:null,lastFight:null,log:[]};}
function shuffled(list,rand){for(let i=list.length-1;i>0;i--){const j=rand(i+1);[list[i],list[j]]=[list[j],list[i]];}return list;}
function initTurn(s,id){
  const awarded=zonesFor(s).map((z,i)=>ownsRegion(s,id,i)?z.bonus:0);
  const base=Math.max(3,Math.floor(owned(s,id)/(classic(s)?2:3)));
  s.turn=id;s.phase="reinforce";
  s.reserve=base+awarded.reduce((sum,n)=>sum+n,0);
  s.general=base;s.restricted=awarded;s.lastFight=null;s.conquered=false;
  s.moveBudget={};
}
function conquestCount(s,id,minimum=1){return Object.values(s.land).filter(t=>t.owner===id&&t.troops>=minimum).length;}
function objectiveText(s,o){
  if(!o)return null;
  if(o.target)return "Elimine você mesmo o exército de "+(player(s,o.target)?.name||"seu alvo")+". Se outro jogador eliminar o alvo, seu objetivo passa a 24 territórios.";
  if(o.territories)return "Controle "+o.territories+" territórios"+(o.troops?" com pelo menos "+o.troops+" exércitos em cada.":".");
  return "Domine "+o.regions.map(z=>zones[z].name).join(" e ")+(o.extra?", mais um continente à sua escolha.":".");
}
function checkVictory(s,id){
  const o=s.objectives?.[id];
  let won=owned(s,id)===boardFor(s).length;
  if(classic(s)&&o){
    if(o.target)won||=s.defeated[o.target]===id;
    else if(o.territories)won||=conquestCount(s,id,o.troops)>=o.territories;
    else won||=o.regions.every(z=>ownsRegion(s,id,z))&&(!o.extra||zones.some((_,i)=>!o.regions.includes(i)&&ownsRegion(s,id,i)));
  }
  if(won){s.phase="done";s.winner=id;note(s,player(s,id).name+" venceu a partida!");}
  return won;
}
function nextTrade(s){return tradeValues[s.tradeCount]??(25+5*(s.tradeCount-tradeValues.length));}
function drawCard(s,id,rand){
  if(!illustrated(s)&&s.hands[id].length>=5)return;
  if(!s.deck.length&&s.discard.length){s.deck=shuffled(s.discard,rand);s.discard=[];}
  if(s.deck.length){s.hands[id].push(s.deck.pop());note(s,player(s,id).name+" recebeu uma carta.");}
}
function exchange(s,id,ids){
  rule(s.phase==="reinforce","A troca só pode ser feita na fase de reforços.");
  const hand=s.hands[id];
  rule(Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&ids.every(x=>hand.includes(x)),"Selecione três cartas suas.");
  const fixed=ids.map(x=>cardMap.get(x).symbol).filter(x=>x!=="curinga");
  rule(new Set(fixed).size===fixed.length||new Set(fixed).size===1,"Use três símbolos iguais ou três diferentes. O curinga vale qualquer símbolo.");
  const gain=nextTrade(s);
  s.hands[id]=hand.filter(x=>!ids.includes(x));s.discard.push(...ids);s.tradeCount++;
  s.general+=gain;s.reserve+=gain;
  for(const key of ids)if(s.land[key]?.owner===id)s.land[key].troops+=2;
  note(s,player(s,id).name+" trocou cartas por "+gain+" reforços.");
  checkVictory(s,id);
}
export function join(s,p){
  rule(s.phase==="lobby","A partida já começou.",409);
  rule(s.players.length<(classic(s)?maxPlayers:4),"A sala está cheia.",409);
  rule(!s.players.some(item=>item.name.toLocaleLowerCase("pt-BR")===p.name.toLocaleLowerCase("pt-BR")),"Esse apelido já está em uso.",409);
  s.players.push(p);note(s,p.name+" entrou na sala.");
}
export function apply(s,id,a,rand=draw){
  const p=player(s,id);
  rule(p,"Entre na sala primeiro.",401);
  rule(a&&typeof a.op==="string","Ação inválida.");
  if(a.op==="leave"){
    rule(s.phase==="lobby","Você pode fechar e voltar à partida neste navegador.",409);
    s.players=s.players.filter(x=>x.id!==id);
    if(s.host===id)s.host=s.players[0]?.id??null;
    note(s,p.name+" saiu da sala.");return;
  }
  if(a.op==="start"){
    rule(s.phase==="lobby"&&s.host===id,"Só quem criou a sala inicia a partida.",403);
    rule(s.players.length>=2,"Aguardando pelo menos 2 jogadores.",409);
    const order=shuffled([...s.players],rand);
    s.players=order;
    const map=boardFor(s);
    shuffled(map.map(t=>t.id),rand).forEach((key,i)=>s.land[key]={owner:order[i%order.length].id,troops:classic(s)?1:3});
    if(classic(s)){
      s.deck=shuffled([...cardMap.keys()],rand);s.discard=[];s.tradeCount=0;s.defeated={};
      s.hands=Object.fromEntries(order.map(p=>[p.id,[]]));s.objectives={};
      const pool=[...objectiveTemplates,...(order.length>=3?order.map(t=>({target:t.id})):[])];
      for(const person of order){
        const options=pool.map((o,i)=>[o,i]).filter(([o])=>o.target!==person.id);
        const [o,pos]=options[rand(options.length)];
        s.objectives[person.id]=o;pool.splice(pos,1);
      }
    }
    s.round=1;s.first=order[classic(s)?map.length%order.length:0].id;
    initTurn(s,s.first);note(s,player(s,s.turn).name+" começa a partida.");return;
  }
  rule(s.phase!=="lobby"&&s.phase!=="done"&&s.turn===id,"Não é a sua vez.",409);
  const source=typeof a.from==="string"&&area(s,a.from) ? s.land[a.from] : null;
  const target=typeof a.to==="string"&&area(s,a.to) ? s.land[a.to] : null;
  switch(a.op){
    case "trade":
      rule(classic(s),"Esta sala usa as regras antigas.");
      exchange(s,id,a.ids);return;
    case "reinforce":{
      rule(s.phase==="reinforce"&&target?.owner===id,"Escolha um território seu para reforçar.");
      if(classic(s))rule(s.hands[id].length<5,"Troque três cartas antes de colocar seus reforços.");
      const z=area(s,a.to).z;
      const allowed=classic(s)?s.general+s.restricted[z]:s.reserve;
      rule(Number.isInteger(a.amount)&&a.amount>0&&a.amount<=allowed,"Quantidade inválida. Bônus de continente só pode ser usado no próprio continente.");
      target.troops+=a.amount;s.reserve-=a.amount;
      if(classic(s)){
        const regional=Math.min(a.amount,s.restricted[z]);s.restricted[z]-=regional;s.general-=a.amount-regional;
      }
      note(s,p.name+" reforçou "+area(s,a.to).name+" (+"+a.amount+").");
      if(classic(s)&&s.round>1&&checkVictory(s,id))return;
      if(!s.reserve)s.phase=classic(s)&&s.round===1?"setupEnd":"attack";
      return;
    }
    case "attack":{
      rule(s.phase==="attack"&&source?.owner===id&&target&&target.owner!==id,"Escolha um território inimigo para atacar.");
      rule(source.troops>1&&area(s,a.from)?.neighbors.includes(a.to),"O ataque exige vizinhança e pelo menos 2 exércitos.");
      const cap=Math.min(3,source.troops-1), size=classic(s)?a.amount:cap;
      rule(Number.isInteger(size)&&size>=1&&size<=cap,"Escolha quantos dados de ataque deseja usar.");
      const dice=n=>Array.from({length:n},()=>1+rand(6)).sort((a,b)=>b-a);
      const attacker=dice(size),defender=dice(Math.min(3,target.troops));
      const pairs=Math.min(attacker.length,defender.length);
      let lossA=0,lossD=0;
      for(let i=0;i<pairs;i++)if(attacker[i]>defender[i])lossD++;else lossA++;
      source.troops-=lossA;target.troops-=lossD;
      const conquered=!target.troops;
      if(conquered){
        const old=target.owner;
        const march=Math.max(1,Math.min(size-lossA,source.troops-1));
        const manual=illustrated(s);
        source.troops-=manual?1:march;target.troops=manual?1:march;target.owner=id;
        if(manual&&march>1){s.occupation={from:a.from,to:a.to,max:march};s.phase="occupy";}
        note(s,p.name+" conquistou "+area(s,a.to).name+".");
        if(classic(s)){
          s.conquered=true;
          if(!owned(s,old)){
            s.defeated[old]=id;
            for(const rival of s.players)if(rival.id!==id&&s.objectives[rival.id]?.target===old)s.objectives[rival.id]={territories:24};
            if(illustrated(s)){
              const taken=shuffled([...s.hands[old]],rand),space=Math.max(0,5-s.hands[id].length);
              s.hands[id].push(...taken.slice(0,space));s.discard.push(...taken.slice(space));s.hands[old]=[];
            }else{
              const loot=shuffled([...s.hands[id],...s.hands[old]],rand);
              s.hands[id]=loot.slice(0,5);s.discard.push(...loot.slice(5));s.hands[old]=[];
            }
            note(s,player(s,old).name+" foi eliminado.");
          }
        }
      } else note(s,p.name+" atacou "+area(s,a.to).name+".");
      s.lastFight={attacker,defender,lossA,lossD,conquered,from:a.from,to:a.to};
      if(conquered&&s.phase!=="occupy")checkVictory(s,id);
      return;
    }
    case "occupy":{
      rule(illustrated(s)&&s.phase==="occupy"&&s.occupation,"Não há uma conquista pendente.");
      const {from,to,max}=s.occupation;
      rule(Number.isInteger(a.amount)&&a.amount>=1&&a.amount<=max,"Escolha de 1 a "+max+" exércitos para ocupar.");
      s.land[from].troops-=a.amount-1;s.land[to].troops+=a.amount-1;
      delete s.occupation;s.phase="attack";
      note(s,p.name+" ocupou "+area(s,to).name+" com "+a.amount+" exército(s).");
      checkVictory(s,id);return;
    }
    case "position":
      rule(s.phase==="attack","Você já saiu da fase de ataque.");
      s.phase="move";s.moveBudget=Object.fromEntries(Object.entries(s.land).filter(([,t])=>t.owner===id).map(([key,t])=>[key,t.troops-1]));return;
    case "move":{
      rule(s.phase==="move"&&source?.owner===id&&target?.owner===id&&area(s,a.from)?.neighbors.includes(a.to),"Escolha dois territórios vizinhos seus.");
      const remaining=classic(s)?s.moveBudget[a.from]:source.troops-1;
      rule(Number.isInteger(a.amount)&&a.amount>0&&a.amount<=remaining&&a.amount<source.troops,"Deixe um exército na origem. Exércitos recém-movidos não podem avançar de novo no mesmo turno.");
      source.troops-=a.amount;target.troops+=a.amount;
      note(s,p.name+" deslocou "+a.amount+" exército(s) para "+area(s,a.to).name+".");
      if(classic(s)){s.moveBudget[a.from]-=a.amount;checkVictory(s,id);}else end(s,rand);
      return;
    }
    case "end":
      rule(s.phase==="move"||s.phase==="setupEnd","Finalize a fase de ataque primeiro.");
      end(s,rand);return;
    default:throw new GameError("Ação desconhecida.");
  }
}
function end(s,rand){
  if(classic(s)&&s.conquered)drawCard(s,s.turn,rand);
  const current=s.players.findIndex(p=>p.id===s.turn),n=s.players.length;
  let step=1;
  while(step<n&&!owned(s,s.players[(current+step)%n].id))step++;
  if(classic(s)){
    const startIndex=s.players.findIndex(p=>p.id===s.first);
    for(let i=1;i<=step;i++)if((current+i)%n===startIndex)s.round++;
  }else if((current+step)%n<=current)s.round++;
  const next=s.players[(current+step)%n].id;
  initTurn(s,next);note(s,"Vez de "+player(s,next).name+".");
}
export function view(s,id,rev){
  const {deck,discard,hands,objectives,defeated,moveBudget,players,...safe}=s;
  return {...safe,players:players.map(p=>({id:p.id,name:p.name,cards:hands?.[p.id]?.length??0})),me:id,rev,
    hand:(hands?.[id]??[]).map(key=>{const card=cardMap.get(key);return illustrated(s)&&key==="bolivia"?{...card,name:"Peru"}:card;}),objective:objectiveText(s,objectives?.[id]),
    winnerObjective:s.winner?objectiveText(s,objectives?.[s.winner]):null,
    moveBudget:s.turn===id&&s.phase==="move"?moveBudget:undefined,
    nextTrade:classic(s)&&s.phase!=="lobby"?nextTrade(s):null};
}
