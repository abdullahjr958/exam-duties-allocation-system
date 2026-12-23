import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
export class AppError extends Error {
  constructor(public status:number, public code:string, message:string, public fields?:unknown) {super(message);}
}
export const asyncRoute = (handler:RequestHandler):RequestHandler => (req,res,next) => { Promise.resolve(handler(req,res,next)).catch(next); };
export const errorHandler:ErrorRequestHandler = (error,_req,res,_next) => {
  if(error instanceof ZodError) { res.status(400).json({error:{code:'VALIDATION',message:'Please check the submitted fields',fields:error.flatten()}}); return; }
  if(error instanceof AppError) {res.status(error.status).json({error:{code:error.code,message:error.message,...(error.fields?{fields:error.fields}:{})}});return;}
  const code=error?.code;
  if(code==='P2002') {res.status(409).json({error:{code:'DUPLICATE',message:'A record with that username, code, name or email already exists'}});return;}
  if(code==='P2025'||code==='P2003') {res.status(404).json({error:{code:'NOT_FOUND',message:'A referenced record no longer exists'}});return;}
  if(code==='P2034') {res.status(409).json({error:{code:'CONCURRENT_CHANGE',message:'Data changed during this request. Refresh and retry.'}});return;}
  if(error?.type==='entity.parse.failed'||error?.type==='entity.too.large') {res.status(400).json({error:{code:'INVALID_BODY',message:'Request body is invalid or too large'}});return;}
  _req.log?.error({err:error},'Request failed');
  res.status(500).json({error:{code:'INTERNAL',message:'The request could not be completed'}});
};
