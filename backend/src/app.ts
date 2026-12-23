import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import {pinoHttp} from 'pino-http';
import bcrypt from 'bcryptjs';
import type {PrismaClient} from '@exam/database';
import {authenticate,coordinator,csrf,setSession,sessionCookie,type SessionUser} from './auth.js';
import type {Config} from './config.js';
import {AppError,asyncRoute,errorHandler} from './errors.js';
import {loginSchema} from './schemas.js';
import {dataRoutes} from './routes/data.js';
import {rosterRoutes} from './routes/rosters.js';
import type {PublicationNotice} from './services/rosters.js';

export function createApp({db,config,onPublished}:{db:PrismaClient;config:Config;onPublished?:(notice:PublicationNotice)=>Promise<void>|void}) {
  const app=express();app.disable('x-powered-by');
  app.use(helmet({contentSecurityPolicy:{directives:{'script-src':["'self'"],'style-src':["'self'","'unsafe-inline'"],'connect-src':["'self'"]}}}));
  app.use(pinoHttp({enabled:process.env.NODE_ENV!=='test',redact:['req.headers.cookie','req.headers.authorization','res.headers["set-cookie"]'],serializers:{req:req=>({method:req.method,url:req.url,remoteAddress:req.remoteAddress})}}));
  app.use(cors({origin:config.appOrigin,credentials:true}));
  app.use(express.json({limit:'256kb'}));app.use(cookieParser());
  app.get('/api/health',(_req,res)=>res.json({data:{status:'ok'}}));
  app.get('/api/ready',asyncRoute(async(_req,res)=>{await db.$queryRaw`SELECT 1`;res.json({data:{status:'ready'}});}));
  app.use('/api',csrf(config));
  const loginLimiter=rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:'draft-7',legacyHeaders:false,message:{error:{code:'RATE_LIMIT',message:'Too many login attempts. Please try again later'}}});
  // Fixed valid hash makes unknown-user comparisons follow the same slow path.
  const dummyHash='$2b$12$KtYwB9D0.yC7fe.HI6hLVuNPF9b.T1IGgyvCLN6mpdY.0mWwVuG7u';
  app.post('/api/auth/login',loginLimiter,asyncRoute(async(req,res)=>{
    const {username,password}=loginSchema.parse(req.body);
    const user=await db.user.findUnique({where:{username},include:{staff:true}});
    const valid=await bcrypt.compare(password,user?.passwordHash??dummyHash);
    if(!valid||!user?.active||(user.role==='STAFF'&&(!user.staffId||!user.staff?.active)))throw new AppError(401,'INVALID_CREDENTIALS','Incorrect username or password');
    const view:SessionUser={id:user.id,username:user.username,role:user.role,staffId:user.staffId};
    setSession(res,view,config);res.setHeader('Cache-Control','no-store');res.json({data:view});
  }));
  app.post('/api/auth/logout',(_req,res)=>{res.clearCookie(sessionCookie,{httpOnly:true,secure:config.production,sameSite:'lax',path:'/'});res.json({data:{loggedOut:true}});});
  app.get('/api/auth/me',authenticate(db,config),(req,res)=>res.json({data:req.user}));
  app.use('/api/rosters',authenticate(db,config),rosterRoutes(db,onPublished));
  app.get('/api/audit',authenticate(db,config),coordinator,asyncRoute(async(_req,res)=>{res.json({data:await db.auditEntry.findMany({orderBy:{createdAt:'desc'}})});}));
  const data=dataRoutes(db);
  app.use('/api/staff',authenticate(db,config),coordinator);
  app.use('/api/rooms',authenticate(db,config),coordinator);
  app.use('/api/sessions',authenticate(db,config),coordinator);
  app.use('/api',data);
  app.use('/api',(_req,_res,next)=>next(new AppError(404,'NOT_FOUND','API endpoint does not exist')));
  app.use(errorHandler);
  return app;
}
