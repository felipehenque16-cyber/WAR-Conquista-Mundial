import {territoryArtwork,routeArtwork} from "./atlas.mjs";
// Nomes e continentes da edição clássica. A cartografia vetorial é esquemática e original.
export const zones=[
 {name:"América do Norte",bonus:5,color:"#ed9c5c"},
 {name:"América do Sul",bonus:2,color:"#9fca65"},
 {name:"Europa",bonus:5,color:"#7ebde3"},
 {name:"África",bonus:3,color:"#e993ac"},
 {name:"Ásia",bonus:7,color:"#e9c75e"},
 {name:"Oceania",bonus:2,color:"#aa97e3"}
];
const catalog=[
 [["alaska","Alasca","ALA",70,125],["mackenzie","Mackenzie","MAC",146,109],["groenlandia","Groenlândia","GRO",325,73],["vancouver","Vancouver","VAN",124,157],["ottawa","Ottawa","OTT",190,145],["labrador","Labrador","LAB",261,132],["california","Califórnia","CAL",112,209],["nova-york","Nova York","NY",204,194],["mexico","México","MEX",146,246]],
 [["venezuela","Venezuela","VEN",222,300],["brasil","Brasil","BRA",281,349],["bolivia","Bolívia","BOL",235,371],["argentina","Argentina","ARG",217,429]],
 [["islandia","Islândia","ISL",401,119],["inglaterra","Inglaterra","ING",397,169],["suecia","Suécia","SUE",483,117],["franca","França","FRA",413,218],["alemanha","Alemanha","ALE",461,175],["polonia","Polônia","POL",515,192],["moscou","Moscou","MOS",552,130]],
 [["argelia","Argélia","ALG",407,285],["egito","Egito","EGI",487,265],["sudao","Sudão","SUD",510,325],["congo","Congo","CON",461,356],["africa-sul","África do Sul","AFS",474,420],["madagascar","Madagascar","MAD",551,408]],
 [["oriente","Oriente Médio","ORI",569,258],["aral","Aral","ARA",618,187],["omsk","Omsk","OMS",623,128],["dudinka","Dudinka","DUD",660,76],["siberia","Sibéria","SIB",728,105],["tchita","Tchita","TCH",742,151],["vladivostok","Vladivostok","VLA",849,115],["mongolia","Mongólia","MON",735,198],["china","China","CHI",783,235],["japao","Japão","JAP",905,203],["india","Índia","IND",651,264],["vietna","Vietnã","VIE",746,290]],
 [["sumatra","Sumatra","SUM",723,355],["borneo","Bornéu","BOR",794,331],["nova-guine","Nova Guiné","NG",866,354],["australia","Austrália","AUS",811,429]]
];
export const board=catalog.flatMap((group,z)=>group.map(([id,name,tag,x,y])=>({id,name,tag,x,y,z,neighbors:[]})));
const index=new Map(board.map(t=>[t.id,t]));
const edges=[
 ["alaska","mackenzie vancouver vladivostok"],["mackenzie","vancouver ottawa groenlandia"],["groenlandia","labrador ottawa islandia"],["vancouver","ottawa california"],["ottawa","labrador nova-york california"],["labrador","nova-york"],["california","nova-york mexico"],["nova-york","mexico"],["mexico","venezuela"],
 ["venezuela","brasil bolivia"],["brasil","bolivia argentina argelia"],["bolivia","argentina"],
 ["islandia","inglaterra suecia"],["inglaterra","suecia alemanha franca"],["suecia","alemanha moscou"],["franca","alemanha polonia argelia"],["alemanha","polonia"],["polonia","moscou egito oriente"],["moscou","oriente aral omsk"],
 ["argelia","egito sudao congo"],["egito","sudao oriente"],["sudao","congo africa-sul madagascar"],["congo","africa-sul"],["africa-sul","madagascar"],
 ["oriente","aral india"],["aral","omsk china india"],["omsk","dudinka siberia china"],["dudinka","siberia tchita"],["siberia","tchita vladivostok"],["tchita","vladivostok mongolia"],["vladivostok","mongolia japao"],["mongolia","china japao"],["china","india vietna"],["india","vietna"],["vietna","sumatra"],
 ["sumatra","borneo australia"],["borneo","nova-guine australia"],["nova-guine","australia"]
];
for(const [a,list] of edges)for(const b of list.split(" ")){
 if(!index.get(a).neighbors.includes(b))index.get(a).neighbors.push(b);
 if(!index.get(b).neighbors.includes(a))index.get(b).neighbors.push(a);
}
export const coastlines=[
 ["0","M34 132 42 111 69 98 109 105 137 86 172 91 202 100 216 115 240 108 263 117 275 139 260 159 235 168 225 186 218 212 185 222 167 234 179 250 171 263 190 279 181 286 158 275 143 262 126 251 111 230 92 213 86 183 74 165 50 155Z M279 53 318 39 350 43 373 52 367 66 348 81 306 99 285 93 288 77Z"],
 ["1","M196 295 216 279 235 286 246 299 274 304 299 327 313 345 305 365 283 376 263 396 252 422 230 461 215 471 202 447 203 422 199 403 192 386 192 367 186 344 193 323Z"],
 ["2","M378 111 393 106 414 111 414 127 389 132 376 123Z M378 159 388 143 409 145 414 163 409 185 394 190 376 182Z M397 210 419 198 432 178 447 164 443 150 462 133 468 104 485 91 504 107 503 134 518 145 520 124 539 109 578 112 598 131 588 149 575 162 578 176 559 191 549 206 523 221 503 222 491 211 479 204 475 224 463 227 454 211 430 234 397 235 388 223Z"],
 ["3","M384 256 406 240 440 242 455 252 484 248 503 259 511 285 526 298 551 306 540 328 522 341 518 366 508 379 504 409 489 445 470 451 449 434 444 402 424 382 423 351 399 340 379 316 372 292Z M541 402 551 383 567 390 565 411 555 431 544 432Z"],
 ["4","M576 118 589 91 621 80 642 62 674 52 699 62 725 71 752 62 789 72 806 90 837 89 878 95 895 115 869 128 858 151 850 167 832 168 829 192 810 210 805 242 796 260 775 266 767 289 751 308 736 300 726 282 705 260 694 257 687 275 664 302 649 289 635 274 623 251 610 244 603 229 587 247 564 282 544 270 539 247 555 223 563 208 570 182 583 164 571 147Z M885 182 905 172 921 187 915 209 901 228 881 222 879 208Z"],
 ["5","M694 329 711 334 733 351 746 375 735 383 719 372 704 356Z M777 316 806 313 821 332 801 351 778 344Z M842 337 865 339 886 350 901 371 895 379 877 370 862 363 848 362Z M754 413 773 395 798 390 809 375 829 383 846 405 867 409 877 431 862 453 837 468 804 464 792 450 769 456 751 442Z"]
];
export const oceanLinks=[["alaska","vladivostok"],["groenlandia","islandia"],["islandia","inglaterra"],["islandia","suecia"],["inglaterra","franca"],["brasil","argelia"],["franca","argelia"],["polonia","egito"],["africa-sul","madagascar"],["sudao","madagascar"],["vladivostok","japao"],["mongolia","japao"],["vietna","sumatra"],["sumatra","australia"],["borneo","australia"],["borneo","nova-guine"],["nova-guine","australia"]];
const legacyNames=[
 ["Farol de Vidro","Porto Âmbar","Vale Frio","Serra Azul"],["Passo do Vento","Costa de Ferro","Campo de Rubi","Muralha"],
 ["Deserto de Sal","Oásis do Sol","Duna Alta","Terra do Cobre"],["Delta da Lua","Porto do Dragão","Estreito Verde","Ilha do Lótus"]
];
export const legacyZones=["Costa Boreal","Arco Rubro","Cinturão Dourado","Ilhas do Leste"].map((name,i)=>({name,bonus:2,color:zones[i].color}));
export const legacyBoard=legacyNames.flatMap((group,z)=>group.map((name,i)=>{
 const q=(z%2)*2+i%2,r=Math.floor(z/2)*2+Math.floor(i/2);
 const steps=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
 return{id:q+":"+r,q,r,x:180+q*121+r*60.5,y:86+r*102,name,tag:String.fromCharCode(65+q)+(r+1),z,neighbors:steps.map(([a,b])=>[q+a,r+b]).filter(([a,b])=>a>=0&&a<4&&b>=0&&b<4).map(pair=>pair.join(":"))};
}));
const legacyIndex=new Map(legacyBoard.map(t=>[t.id,t]));
export const byId=(id,classic=true)=>(classic?index:legacyIndex).get(id);
export const maxPlayers=6;

// Topology of the illustrated edition, kept separate so ongoing rooms don't change.
export const illustratedZones=zones.map((z,i)=>({...z,color:["#f8ae4e","#46cc71","#51baf6","#f055a7","#f9da61","#f2756d"][i]}));
const borders=[
 ["alaska","mackenzie vancouver"],["mackenzie","vancouver ottawa"],["vancouver","ottawa california"],["ottawa","labrador california nova-york"],["labrador","nova-york"],["california","nova-york mexico"],["nova-york","mexico"],
 ["venezuela","brasil bolivia"],["brasil","bolivia argentina"],["bolivia","argentina"],
 ["suecia","alemanha moscou"],["franca","alemanha polonia"],["alemanha","polonia"],["polonia","moscou"],["moscou","oriente aral omsk"],
 ["argelia","egito sudao congo"],["egito","sudao oriente"],["sudao","congo africa-sul"],["congo","africa-sul"],
 ["oriente","aral india"],["aral","omsk dudinka tchita china india"],["omsk","dudinka"],["dudinka","siberia tchita"],["siberia","tchita vladivostok"],["tchita","vladivostok mongolia"],["vladivostok","mongolia"],["mongolia","china"],["china","india vietna"],["india","vietna"]
];
export const illustratedBoard=board.map(t=>{
  const [x,y]=territoryArtwork[t.id];
  return {...t,name:t.id==="bolivia"?"Peru":t.name,x,y,neighbors:[]};
});
const illustratedIndex=new Map(illustratedBoard.map(t=>[t.id,t]));
for(const [id,others] of [...borders,...routeArtwork]){
  for(const other of others.split(" ")){
    const a=illustratedIndex.get(id),b=illustratedIndex.get(other);
    if(!a.neighbors.includes(other))a.neighbors.push(other);
    if(!b.neighbors.includes(id))b.neighbors.push(id);
  }
}
export const illustratedById=id=>illustratedIndex.get(id);
