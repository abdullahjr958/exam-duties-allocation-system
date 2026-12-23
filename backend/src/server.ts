import {createServer} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express from 'express';
import {createDatabase} from '@exam/database';
import {readConfig} from './config.js';
import {createApp} from './app.js';
import {createSockets} from './sockets.js';

const config=readConfig(), db=createDatabase();
const app=createApp({db,config,onPublished:notice=>sockets.notify(notice)});
if(process.env.VERCEL==='1'&&!process.env.SOCKET_DATABASE_URL)throw new Error('SOCKET_DATABASE_URL is required on Vercel for shared live updates');
const server=createServer(app);const sockets=createSockets(server,db,config,{databaseUrl:process.env.SOCKET_DATABASE_URL||undefined});
if(config.production){
  const frontend=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../frontend/dist');
  app.use(express.static(frontend));
  app.get('*',(_req,res)=>res.sendFile(path.join(frontend,'index.html')));
}
await db.$connect();
server.listen(config.port,'0.0.0.0',()=>console.log(`Exam Duties API listening on ${config.port}`));
let stopping=false;
async function shutdown(){
  if(stopping)return;stopping=true;
  await sockets.close();await db.$disconnect();
}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
