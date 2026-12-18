import { DatabaseSync } from "node:sqlite";
import {readFileSync} from "node:fs";
export function localDb(path=":memory:"){
  const db=new DatabaseSync(path);
  db.exec(readFileSync("drizzle/0000_rooms.sql","utf8").replace("CREATE TABLE ","CREATE TABLE IF NOT EXISTS ").replace("CREATE INDEX ","CREATE INDEX IF NOT EXISTS "));
  return {prepare(sql){return {bind(...args){return {
    async first(){return db.prepare(sql).get(...args)||null;},
    async run(){return {meta:{changes:db.prepare(sql).run(...args).changes}};}
  };}};}};
}
