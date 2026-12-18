import {board,zones,byId,maxPlayers} from "./board.mjs";
export class GameError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const rule=(ok,message,status)=>{if(!ok)throw new GameError(message,status);};
const player=(s,id)=>s.players.find(p=>p.id===id);
const owned=(s,id)=>Object.values(s.land).filter(t=>t.owner===id).length;
const note=(s,message)=>{s.log.push(message);if(s.log.length>12)s.log.shift();};
export function draw(max){
  const b=new Uint32Array(1), ceiling=Math.floor(4294967296/max)*max;
  do{crypto.getRandomValues(b);}while(b[0]>=ceiling);
  return b[0]%max;
}
export function fresh(code,p){return{code,host:p.id,players:[p],phase:"lobby",turn:null,round:0,reserve:0,land:{},winner:null,lastFight:null,log:[]};}
function shuffled(list,rand){for(let i=list.length-1;i>0;i--){const j=rand(i+1);[list[i],list[j]]=[list[j],list[i]];}return list;}
function reinforcement(s,id){
  const regions=zones.reduce((sum,z,i)=>sum+(board.filter(t=>t.z===i).every(t=>s.land[t.id].owner===id)?z.bonus:0),0);
  return Math.max(3,Math.floor(owned(s,id)/3))+regions;
}
export function join(s,p){
  rule(s.phase==="lobby","A partida já começou.",409);
  rule(s.players.length<maxPlayers,"A sala já tem quatro jogadores.",409);
  rule(!s.players.some(item=>item.name.toLocaleLowerCase("pt-BR")===p.name.toLocaleLowerCase("pt-BR")),"Esse apelido já está em uso.",409);
  s.players.push(p);
  note(s,p.name+" entrou na sala.");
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
    shuffled(board.map(t=>t.id),rand).forEach((key,i)=>s.land[key]={owner:order[i%order.length].id,troops:3});
    s.turn=order[0].id;s.round=1;s.phase="reinforce";s.reserve=reinforcement(s,s.turn);
    note(s,order[0].name+" começa a partida.");
    return;
  }
  rule(s.phase!=="lobby"&&s.phase!=="done"&&s.turn===id,"Não é a sua vez.",409);
  const source=typeof a.from==="string" ? s.land[a.from] : null;
  const target=typeof a.to==="string" ? s.land[a.to] : null;
  switch(a.op){
    case "reinforce":{
      rule(s.phase==="reinforce"&&target?.owner===id,"Escolha um território seu para reforçar.");
      rule(Number.isInteger(a.amount)&&a.amount>0&&a.amount<=s.reserve,"Quantidade de reforços inválida.");
      target.troops+=a.amount;s.reserve-=a.amount;
      note(s,p.name+" reforçou "+byId(a.to).name+" (+"+a.amount+").");
      if(!s.reserve)s.phase="attack";
      return;
    }
    case "attack":{
      rule(s.phase==="attack"&&source?.owner===id&&target&&target.owner!==id,"Escolha um território inimigo para atacar.");
      rule(source.troops>1&&byId(a.from)?.neighbors.includes(a.to),"O ataque exige vizinhança e pelo menos 2 tropas.");
      const dice=n=>Array.from({length:n},()=>1+rand(6)).sort((a,b)=>b-a);
      const attacker=dice(Math.min(3,source.troops-1)),defender=dice(Math.min(3,target.troops));
      const pairs=Math.min(attacker.length,defender.length);
      let lossA=0,lossD=0;
      for(let i=0;i<pairs;i++)if(attacker[i]>defender[i])lossD++;else lossA++;
      source.troops-=lossA;target.troops-=lossD;
      const conquered=!target.troops;
      if(conquered){
        const march=Math.min(attacker.length,source.troops-1);
        source.troops-=march;target.troops=march;target.owner=id;
        note(s,p.name+" conquistou "+byId(a.to).name+".");
      } else note(s,p.name+" atacou "+byId(a.to).name+".");
      s.lastFight={attacker,defender,lossA,lossD,conquered,from:a.from,to:a.to};
      if(owned(s,id)===board.length){s.phase="done";s.winner=id;note(s,p.name+" venceu a partida!");}
      return;
    }
    case "position":
      rule(s.phase==="attack","Você já saiu da fase de ataque.");
      s.phase="move";return;
    case "move":
      rule(s.phase==="move"&&source?.owner===id&&target?.owner===id&&byId(a.from)?.neighbors.includes(a.to),"Escolha dois territórios vizinhos seus.");
      rule(Number.isInteger(a.amount)&&a.amount>0&&a.amount<source.troops,"Deixe pelo menos 1 tropa no território de origem.");
      source.troops-=a.amount;target.troops+=a.amount;
      note(s,p.name+" moveu "+a.amount+" tropa(s) para "+byId(a.to).name+".");
      end(s);return;
    case "end":
      rule(s.phase==="move","Finalize a fase de ataque primeiro.");
      end(s);return;
    default:throw new GameError("Ação desconhecida.");
  }
}
function end(s){
  const current=s.players.findIndex(p=>p.id===s.turn),n=s.players.length;
  let step=1;
  while(step<n&&!owned(s,s.players[(current+step)%n].id))step++;
  const next=(current+step)%n;
  if(next<=current)s.round++;
  s.turn=s.players[next].id;s.reserve=reinforcement(s,s.turn);s.phase="reinforce";s.lastFight=null;
  note(s,"Vez de "+s.players[next].name+".");
}
export function view(s,id,rev){
  return {...s,players:s.players.map(p=>({id:p.id,name:p.name})),me:id,rev};
}
