import {Server} from 'socket.io';
import {createAdapter} from '@socket.io/postgres-adapter';
import pg from 'pg';
import jwt from 'jsonwebtoken';
import type {Server as HttpServer} from 'node:http';
import type {PrismaClient} from '@exam/database';
import {verifySession,sessionCookie} from './auth.js';
import type {Config} from './config.js';
import type {PublicationNotice} from './services/rosters.js';

export function createSockets(server:HttpServer,db:PrismaClient,config:Config,options:{databaseUrl?:string}={}) {
  let pool:pg.Pool|undefined;
  let adapterOptions:{channelPrefix:string;tableName:string}|undefined;
  if(options.databaseUrl){
    const parsed=new URL(options.databaseUrl);
    if(parsed.hostname.includes('-pooler.'))throw new Error('SOCKET_DATABASE_URL must use a direct connection; PostgreSQL LISTEN requires a persistent session');
    const schema=parsed.searchParams.get('schema')??'public';
    if(!/^[a-zA-Z_][a-zA-Z0-9_]{0,39}$/.test(schema))throw new Error('Shared socket schema must be an identifier of at most 40 characters');
    pool=new pg.Pool({connectionString:options.databaseUrl,max:3,connectionTimeoutMillis:15000,application_name:'exam-rosters-sockets',enableChannelBinding:parsed.searchParams.get('channel_binding')==='require'});
    // The adapter holds its LISTEN client outside pool.query(). Handle errors on
    // that borrowed client and remove dead sessions so reconnects cannot exhaust the pool.
    const borrowed=new Set<pg.PoolClient>();
    pool.on('acquire',client=>borrowed.add(client));
    pool.on('release',(_error,client)=>borrowed.delete(client));
    pool.on('connect',client=>{
      client.on('error',()=>console.error('Shared live-update database session interrupted'));
      client.on('end',()=>{if(borrowed.delete(client))client.release(true);});
    });
    pool.on('error',()=>console.error('Shared live-update database connection failed'));
    adapterOptions={channelPrefix:`exam-rosters-${schema}`,tableName:`"${schema}"."socket_io_attachments"`};
  }
  const io=new Server(server,{cors:{origin:config.appOrigin,credentials:true}});
  if(pool)io.adapter(createAdapter(pool,{...adapterOptions,errorHandler:()=>console.error('Shared live-update delivery failed')}));
  io.use(async(socket,next)=>{
    try{
      if(socket.handshake.headers.origin&&socket.handshake.headers.origin!==config.appOrigin)throw new Error('Origin rejected');
      const cookies=Object.fromEntries((socket.handshake.headers.cookie??'').split(';').filter(v=>v.includes('=')).map(v=>{const index=v.indexOf('=');return [v.slice(0,index).trim(),decodeURIComponent(v.slice(index+1))];}));
      const token=cookies[sessionCookie];
      const user=await verifySession(token,db,config);
      socket.data.user=user;
      const decoded=jwt.decode(token) as jwt.JwtPayload;
      socket.data.expiresAt=(decoded.exp??0)*1000;
      next();
    }catch{next(new Error('Authentication required'));}
  });
  io.on('connection',socket=>{
    const user=socket.data.user;
    if(user.role==='STAFF'&&user.staffId)socket.join(`staff:${user.staffId}`);
    const timeout=setTimeout(()=>socket.disconnect(true),Math.max(0,socket.data.expiresAt-Date.now()));
    timeout.unref();socket.on('disconnect',()=>clearTimeout(timeout));
  });
  return {io,close:async()=>{await io.close();await pool?.end();},notify:async(notice:PublicationNotice)=>{
    const recipients=await db.staff.findMany({where:{id:{in:notice.staffIds},active:true,user:{active:true}},select:{id:true}});
    await Promise.all(recipients.map(staff=>io.to(`staff:${staff.id}`).timeout(5000).emitWithAck('roster:published',{versionId:notice.versionId,version:notice.version})));
  }};
}
