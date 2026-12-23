import {it,expect,beforeAll,afterAll} from 'vitest';
import {createServer} from 'node:http';
import jwt from 'jsonwebtoken';
import {io as connect,type Socket} from 'socket.io-client';
import {createDatabase} from '@exam/database';
import {createApp} from '../../backend/src/app.js';
import {createSockets} from '../../backend/src/sockets.js';
import {sessionCookie} from '../../backend/src/auth.js';

const db=createDatabase(process.env.TEST_DATABASE_URL);
const config={jwtSecret:'socket-integration-secret-at-least-32-characters',appOrigin:'http://localhost:5173',production:false,port:3001};
const server=createServer(createApp({db,config}));
const sockets=createSockets(server,db,config,{databaseUrl:process.env.TEST_DATABASE_URL});
const secondServer=createServer(createApp({db,config}));
const secondSockets=createSockets(secondServer,db,config,{databaseUrl:process.env.TEST_DATABASE_URL});
const clients:Socket[]=[];
let base='',secondBase='',staffA='',staffB='',userA='',userB='';
beforeAll(async()=>{
  for(const code of ['SOCKET-A','SOCKET-B']){
    const staff=await db.staff.create({data:{staffCode:code,name:code,email:`${code}@example.test`,maxDuties:1,user:{create:{username:code,passwordHash:'not-used-in-socket-test',role:'STAFF'}}},include:{user:true}});
    if(code==='SOCKET-A'){staffA=staff.id;userA=staff.user!.id;}else{staffB=staff.id;userB=staff.user!.id;}
  }
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  await new Promise<void>(resolve=>secondServer.listen(0,'127.0.0.1',resolve));
  secondBase=`http://127.0.0.1:${(secondServer.address() as {port:number}).port}`;
  base=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
});
afterAll(async()=>{clients.forEach(s=>s.disconnect());await sockets.close();await secondSockets.close();server.close();secondServer.close();await db.$disconnect();});
function client(userId?:string,endpoint=base){
  const token=userId?jwt.sign({sub:userId},config.jwtSecret,{algorithm:'HS256',expiresIn:'1h',issuer:'exam-duties',audience:'exam-client'}):'';
  const socket=connect(endpoint,{autoConnect:false,transports:['websocket'],reconnection:false,extraHeaders:{Origin:config.appOrigin,...(token?{Cookie:`${sessionCookie}=${token}`}:{})}});
  socket.on('roster:published',(_notice,acknowledge?:()=>void)=>acknowledge?.());
  clients.push(socket);return socket;
}
const connected=(socket:Socket)=>new Promise<void>((resolve,reject)=>{socket.once('connect',()=>resolve());socket.once('connect_error',reject);socket.connect();});
it('rejects unauthenticated socket clients',async()=>{
  const socket=client();const error=await new Promise<Error>(resolve=>{socket.once('connect_error',resolve);socket.connect();});
  expect(error.message).toBe('Authentication required');
});
it('delivers a published revision only to affected authenticated staff rooms',async()=>{
  const a=client(userA),b=client(userB);await Promise.all([connected(a),connected(b)]);
  const receivedA:unknown[]=[],receivedB:unknown[]=[];
  a.on('roster:published',v=>receivedA.push(v));b.on('roster:published',v=>receivedB.push(v));
  b.on('test-barrier',(_payload,ack)=>ack());
  // A client cannot subscribe itself to another staff identity.
  b.emit('join',`staff:${staffA}`);
  const arrived=new Promise<void>(resolve=>a.once('roster:published',()=>resolve()));
  await sockets.notify({staffIds:[staffA],versionId:'version-one',version:1});await arrived;
  // Use an acknowledged built-in transport ping as a delivery barrier for B.
  const bSocket=[...sockets.io.sockets.sockets.values()].find(s=>s.data.user.staffId===staffB)!;
  await new Promise<void>(resolve=>bSocket.emit('test-barrier',null,()=>resolve()));
  expect(receivedA).toEqual([{versionId:'version-one',version:1}]);expect(receivedB).toEqual([]);
});
it('delivers revisions across server instances through PostgreSQL while preserving staff isolation',async()=>{
  const a=client(userA,secondBase),b=client(userB,secondBase);
  await Promise.all([connected(a),connected(b)]);
  await expect.poll(()=>secondSockets.io.of('/').adapter.serverCount(),{timeout:10000}).toBe(2);
  const receivedB:unknown[]=[];b.on('roster:published',notice=>receivedB.push(notice));
  const arrived=new Promise<unknown>(resolve=>a.once('roster:published',resolve));
  await sockets.notify({staffIds:[staffA],versionId:'cross-instance-version',version:2});
  expect(await arrived).toEqual({versionId:'cross-instance-version',version:2});
  b.on('test-barrier',(_payload,ack)=>ack());
  const remoteB=[...secondSockets.io.sockets.sockets.values()].find(s=>s.id===b.id)!;
  await new Promise<void>(resolve=>remoteB.emit('test-barrier',null,resolve));
  expect(receivedB).toEqual([]);
});
it('recovers a disconnected PostgreSQL listener without an unhandled client error',async()=>{
  const schema=new URL(process.env.TEST_DATABASE_URL!).searchParams.get('schema')!;
  const listenQuery=`LISTEN "exam-rosters-${schema}#/"`;
  const listeners=()=>db.$queryRaw<{pid:number}[]>`SELECT pid FROM pg_stat_activity WHERE datname=current_database() AND application_name='exam-rosters-sockets' AND query=${listenQuery}`;
  await expect.poll(async()=>(await listeners()).length,{timeout:10000}).toBe(2);
  const [{pid}]=await listeners();
  await db.$queryRaw`SELECT pg_terminate_backend(${pid})`;
  await expect.poll(async()=>(await listeners()).length,{timeout:10000}).toBe(2);
  const remote=client(userA,secondBase);await connected(remote);
  const arrived=new Promise<unknown>(resolve=>remote.once('roster:published',resolve));
  await sockets.notify({staffIds:[staffA],versionId:'after-reconnect',version:3});
  expect(await arrived).toEqual({versionId:'after-reconnect',version:3});
});
