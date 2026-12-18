import {createServer} from "node:http";
import {Readable} from "node:stream";
import worker from "../dist/server/index.js";
import {localDb} from "./local-db.mjs";
const DB=localDb(process.env.WAR_SQLITE||":memory:");
const port=Number(process.env.PORT)||8789;
const server=createServer(async (req,res)=>{
  const url=new URL(req.url,"http://"+req.headers.host);
  const init={method:req.method,headers:req.headers};
  if(!["GET","HEAD"].includes(req.method)){init.body=Readable.toWeb(req);init.duplex="half";}
  const r=await worker.fetch(new Request(url,init),{DB},{waitUntil:p=>p.catch(()=>{})});
  res.writeHead(r.status,Object.fromEntries(r.headers));
  if(r.body)Readable.fromWeb(r.body).pipe(res);else res.end();
});
server.listen(port,process.env.BIND||"127.0.0.1",()=>console.log("WAR aberto em http://localhost:"+port));
