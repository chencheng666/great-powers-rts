import * as sqlite from 'node:sqlite';
import { join } from 'node:path';
import { chmodSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseWork } from '../src/workshop.js';
import { SessionRateLimit } from './session-rate-limit.mjs';

// 作品独立保存。只发布规范化的地图参数，不接收昵称、链接、程序、战局文件或聊天内容。
export class CommunityWorks {
  constructor(directory) {
    this.directory=directory;
    this.submissions=new SessionRateLimit({capacity:4096,limit:12,windowMs:3600000});
    this.global=new SessionRateLimit({capacity:1,limit:240,windowMs:3600000});
  }
  storage(){
    if(this.db)return this.db;
    const Database=sqlite.DatabaseSync||sqlite.Database;
    const file=join(this.directory,'workshop.sqlite');
    const db=new Database(file);
    try{
      chmodSync(file,0o600);
      db.exec('PRAGMA busy_timeout=1000; CREATE TABLE IF NOT EXISTS works (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, owner TEXT NOT NULL, created INTEGER NOT NULL)');
      this.db=db;
      return db;
    }catch(error){db.close();throw error;}
  }
  async request({req,json,allowed,readBody,visitor}) {
    if(req.method==='GET'){
      const items=this.storage().prepare('SELECT id,code,created FROM works ORDER BY id DESC LIMIT 60').all();
      return json(200,{items});
    }
    if(req.method!=='POST')return json(405,{error:'请使用作品编辑器操作'});
    if(!allowed(req))return json(403,{error:'请在官方网站提交作品'});
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return json(415,{error:'请提交作品参数'});
    if(!this.submissions.accept(visitor)||!this.global.accept(1))return json(429,{error:'提交频繁，请稍后再试'});
    let body;
    try{
      body=await readBody(512);
      if(!body||Object.keys(body).some(k=>!['code','key','remove'].includes(k))||
        typeof body.key!=='string'||!/^[0-9a-f]{64}$/.test(body.key)||
        body.remove!==undefined&&body.remove!==true)throw Error();
      parseWork(body.code);
    }catch{return json(400,{error:'无效的共创作品'});}
    // 作者凭据只保存在创建作品的浏览器。公开列表中没有任何可识别作者的信息。
    const owner=createHash('sha256').update(body.key).digest('hex');
    const db=this.storage(),code=body.code;
    if(body.remove){
      const result=db.prepare('DELETE FROM works WHERE code=? AND owner=?').run(code,owner);
      return result.changes?json(200,{removed:true}):json(403,{error:'请使用提交作品时的浏览器撤回'});
    }
    const prior=db.prepare('SELECT id,owner FROM works WHERE code=?').get(code);
    if(prior)return prior.owner===owner?json(200,{id:prior.id}):json(409,{error:'这份作品已经在社区中'});
    if(db.prepare('SELECT COUNT(*) AS n FROM works').get().n>=5000)return json(503,{error:'社区暂时已满，仍可复制作品码'});
    const result=db.prepare('INSERT INTO works(code,owner,created) VALUES(?,?,?)').run(code,owner,Date.now());
    return json(201,{id:result.lastInsertRowid});
  }
  close(){this.db?.close();this.db=null;}
}
