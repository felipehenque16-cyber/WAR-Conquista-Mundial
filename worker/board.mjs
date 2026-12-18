export const zones=[
  {name:"Costa Boreal",color:"#5eabb5",bonus:2},
  {name:"Arco Rubro",color:"#df7971",bonus:2},
  {name:"Cinturão Dourado",color:"#d7a956",bonus:2},
  {name:"Ilhas do Leste",color:"#ae8bd1",bonus:2}
];
const names=[
  [[0,0,"Farol de Vidro"],[1,0,"Porto Âmbar"],[0,1,"Vale Frio"],[1,1,"Serra Azul"]],
  [[2,0,"Passo do Vento"],[3,0,"Costa de Ferro"],[2,1,"Campo de Rubi"],[3,1,"Muralha"]],
  [[0,2,"Deserto de Sal"],[1,2,"Oásis do Sol"],[0,3,"Duna Alta"],[1,3,"Terra do Cobre"]],
  [[2,2,"Delta da Lua"],[3,2,"Porto do Dragão"],[2,3,"Estreito Verde"],[3,3,"Ilha do Lótus"]]
];
export const board=names.flatMap((region,z)=>region.map(([q,r,name])=>({id:q+":"+r,q,r,name,z})));
const map=new Map(board.map(t=>[t.id,t]));
const steps=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
for(const t of board)t.neighbors=steps.map(([dq,dr])=>(t.q+dq)+":"+(t.r+dr)).filter(id=>map.has(id));
export const byId=id=>map.get(id);
export const maxPlayers=4;
