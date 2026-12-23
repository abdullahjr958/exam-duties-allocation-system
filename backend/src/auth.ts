import type { Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { PrismaClient } from '@exam/database';
import type { Config } from './config.js';
import { AppError, asyncRoute } from './errors.js';

export type SessionUser = {id:string;username:string;role:'COORDINATOR'|'STAFF';staffId:string|null};
declare module 'express-serve-static-core' { interface Request { user?:SessionUser } }
export const sessionCookie = 'exam_session';
export function setSession(res:Response,user:SessionUser,config:Config) {
  const token=jwt.sign({sub:user.id},config.jwtSecret,{expiresIn:'8h',algorithm:'HS256',issuer:'exam-duties',audience:'exam-client'});
  res.cookie(sessionCookie,token,{httpOnly:true,secure:config.production,sameSite:'lax',path:'/',maxAge:8*60*60*1000});
}
export async function verifySession(token:string|undefined,db:PrismaClient,config:Config):Promise<SessionUser> {
  if(!token) throw new AppError(401,'UNAUTHENTICATED','Please log in');
  let id:string;
  try {
    const decoded=jwt.verify(token,config.jwtSecret,{algorithms:['HS256'],issuer:'exam-duties',audience:'exam-client'});
    if(typeof decoded==='string'||typeof decoded.sub!=='string') throw new Error('Invalid session');
    id=decoded.sub;
  } catch {throw new AppError(401,'UNAUTHENTICATED','Your session expired. Please log in again');}
  const user=await db.user.findUnique({where:{id},include:{staff:true}});
  if(!user?.active||(user.role==='STAFF'&&(!user.staff||!user.staff.active))) throw new AppError(401,'UNAUTHENTICATED','Your account is inactive');
  return {id:user.id,username:user.username,role:user.role,staffId:user.staffId};
}
export const authenticate = (db:PrismaClient,config:Config):RequestHandler => asyncRoute(async(req,res,next) => {
  req.user=await verifySession(req.cookies[sessionCookie],db,config);
  res.setHeader('Cache-Control','no-store');
  next();
});
export const coordinator:RequestHandler = (req,_res,next)=> req.user?.role==='COORDINATOR'?next():next(new AppError(403,'FORBIDDEN','Coordinator permission required'));
export const csrf = (config:Config):RequestHandler => (req:Request,_res,next)=> {
  if(['GET','HEAD','OPTIONS'].includes(req.method)) return next();
  if(req.get('X-Requested-With')!=='ExamDuties'||(req.get('Origin')&&req.get('Origin')!==config.appOrigin)) return next(new AppError(403,'CSRF','Request origin could not be verified'));
  next();
};
