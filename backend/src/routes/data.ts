import { Router } from 'express';
import bcrypt from 'bcryptjs';
import type { PrismaClient } from '@exam/database';
import { asyncRoute, AppError } from '../errors.js';
import { changedInputs, transaction, type Tx } from '../repositories/data.js';
import { staffCreateSchema,staffUpdateSchema,windowsSchema,roomSchema,sessionSchema } from '../schemas.js';
import type { z } from 'zod';

const staffView={availability:true,user:{select:{username:true}}} as const;
const sessionView={requirements:{include:{room:true}}} as const;

async function saveSession(tx:Tx,value:z.infer<typeof sessionSchema>,id?:string) {
  const roomIds=value.requirements.map(r=>r.roomId);
  if(await tx.room.count({where:{id:{in:roomIds}}})!==roomIds.length) throw new AppError(404,'NOT_FOUND','One of the selected rooms does not exist');
  const overlap=await tx.roomRequirement.findFirst({where:{roomId:{in:roomIds},session:{...(id?{id:{not:id}}:{}),startsAt:{lt:value.endsAt},endsAt:{gt:value.startsAt}}}});
  if(overlap) throw new AppError(409,'ROOM_OVERLAP','A selected room is already booked during this time');
  const {requirements,...fields}=value;
  const session=id?await tx.examSession.update({where:{id},data:fields}):await tx.examSession.create({data:fields});
  if(id) await tx.roomRequirement.deleteMany({where:{sessionId:id,roomId:{notIn:roomIds}}});
  for(const item of requirements) await tx.roomRequirement.upsert({where:{sessionId_roomId:{sessionId:session.id,roomId:item.roomId}},create:{sessionId:session.id,...item},update:{requiredCount:item.requiredCount}});
  await changedInputs(tx);
  return tx.examSession.findUniqueOrThrow({where:{id:session.id},include:sessionView});
}

export function dataRoutes(db:PrismaClient) {
  const router=Router();
  router.get('/staff',asyncRoute(async(_req,res)=>{res.json({data:await db.staff.findMany({include:staffView,orderBy:{staffCode:'asc'}})});}));
  router.post('/staff',asyncRoute(async(req,res)=>{
    const {username,password,...fields}=staffCreateSchema.parse(req.body);
    const passwordHash=await bcrypt.hash(password,12);
    const result=await transaction(db,async tx=>{
      const staff=await tx.staff.create({data:{...fields,user:{create:{username,passwordHash,role:'STAFF'}}},include:staffView});
      await changedInputs(tx);return staff;
    });
    res.status(201).json({data:result});
  }));
  router.put('/staff/:id',asyncRoute(async(req,res)=>{
    const fields=staffUpdateSchema.parse(req.body);
    const result=await transaction(db,async tx=>{const staff=await tx.staff.update({where:{id:req.params.id},data:fields,include:staffView});await changedInputs(tx);return staff;});
    res.json({data:result});
  }));
  router.put('/staff/:id/availability',asyncRoute(async(req,res)=>{
    const {windows}=windowsSchema.parse(req.body);
    const result=await transaction(db,async tx=>{
      await tx.staff.findUniqueOrThrow({where:{id:req.params.id}});
      await tx.availabilityWindow.deleteMany({where:{staffId:req.params.id}});
      if(windows.length) await tx.availabilityWindow.createMany({data:windows.map(w=>({...w,staffId:req.params.id}))});
      await changedInputs(tx);
      return tx.staff.findUniqueOrThrow({where:{id:req.params.id},include:staffView});
    });res.json({data:result});
  }));
  router.get('/rooms',asyncRoute(async(_req,res)=>{res.json({data:await db.room.findMany({orderBy:{name:'asc'}})});}));
  router.post('/rooms',asyncRoute(async(req,res)=>{
    const value=roomSchema.parse(req.body);
    res.status(201).json({data:await transaction(db,async tx=>{const room=await tx.room.create({data:value});await changedInputs(tx);return room;})});
  }));
  router.put('/rooms/:id',asyncRoute(async(req,res)=>{
    const value=roomSchema.parse(req.body);
    res.json({data:await transaction(db,async tx=>{const room=await tx.room.update({where:{id:req.params.id},data:value});await changedInputs(tx);return room;})});
  }));
  router.get('/sessions',asyncRoute(async(_req,res)=>{res.json({data:await db.examSession.findMany({include:sessionView,orderBy:[{startsAt:'asc'},{courseCode:'asc'}]})});}));
  router.post('/sessions',asyncRoute(async(req,res)=>{
    const value=sessionSchema.parse(req.body);res.status(201).json({data:await transaction(db,tx=>saveSession(tx,value))});
  }));
  router.put('/sessions/:id',asyncRoute(async(req,res)=>{
    const value=sessionSchema.parse(req.body);res.json({data:await transaction(db,tx=>saveSession(tx,value,req.params.id))});
  }));
  return router;
}
