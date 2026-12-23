import {Router} from 'express';
import type {PrismaClient} from '@exam/database';
import {coordinator} from '../auth.js';
import {asyncRoute,AppError} from '../errors.js';
import {generateSchema,replacementSchema,publishSchema,reviseSchema,exportSchema} from '../schemas.js';
import {getDraft,generateDraft,replaceAssignment,reviseDraft,publishDraft,getPublished,listVersions,type PublicationNotice} from '../services/rosters.js';
import {toCsv,streamPdf} from '../exports.js';

export function rosterRoutes(db:PrismaClient,onPublished?:(notice:PublicationNotice)=>Promise<void>|void) {
  const router=Router();
  router.get('/draft',coordinator,asyncRoute(async(_req,res)=>{res.json({data:await getDraft(db)});}));
  router.post('/generate',coordinator,asyncRoute(async(req,res)=>{res.json({data:await generateDraft(db,generateSchema.parse(req.body))});}));
  router.put('/assignments/:id',coordinator,asyncRoute(async(req,res)=>{res.json({data:await replaceAssignment(db,req.params.id,replacementSchema.parse(req.body))});}));
  router.post('/revise',coordinator,asyncRoute(async(req,res)=>{res.json({data:await reviseDraft(db,reviseSchema.parse(req.body))});}));
  router.post('/publish',coordinator,asyncRoute(async(req,res)=>{
    const result=await publishDraft(db,req.user!,publishSchema.parse(req.body));
    // Publication is committed; notification failure must not report a failed publication.
    try {await onPublished?.(result.notice);}catch(error){req.log?.warn({err:error},'Live notification failed after publication');}
    res.json({data:result.published});
  }));
  router.get('/latest',asyncRoute(async(req,res)=>{
    const latest=await db.publishedVersion.findFirst({orderBy:{version:'desc'},select:{id:true}});
    res.json({data:latest?await getPublished(db,latest.id,req.user!):null});
  }));
  router.get('/versions',asyncRoute(async(req,res)=>{res.json({data:await listVersions(db,req.user!)});}));
  router.get('/versions/:id/export',asyncRoute(async(req,res)=>{
    const filter=exportSchema.parse(req.query);
    const view=await getPublished(db,req.params.id,req.user!);
    const localDate=(date:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
    const duties=view.assignments.filter(d=>(!filter.staffId||(filter.staffId==='vacant'?d.staffId===null:d.staffId===filter.staffId))&&(!filter.roomName||d.roomName===filter.roomName)&&(!filter.date||localDate(d.startsAt)===filter.date));
    if(filter.format==='csv')res.type('text/csv').attachment(`exam-duties-v${view.version}.csv`).send(toCsv(duties));
    else streamPdf(res,duties,view.version);
  }));
  router.get('/versions/:id',asyncRoute(async(req,res)=>{if(!req.params.id)throw new AppError(400,'VALIDATION','Version is required');res.json({data:await getPublished(db,req.params.id,req.user!)});}));
  return router;
}
