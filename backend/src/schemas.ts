import { z } from 'zod';

const text = (max = 120) => z.string().trim().min(1).max(max);
export const idSchema = text(100);
const stamp = z.string().datetime({ offset: true }).transform(s => new Date(s));
const interval = z.object({ startsAt: stamp, endsAt: stamp }).refine(v => v.startsAt < v.endsAt, {message:'End must be later than start',path:['endsAt']});
const staffFields = {
  staffCode: text(40), name: text(120), email: z.string().trim().email().max(200),
  maxDuties: z.number().int().min(0).max(1000), maxHours: z.number().min(0).max(10000).nullable().optional().default(null)
};
export const passwordSchema = z.string().min(10).max(128).refine(s => Buffer.byteLength(s, 'utf8') <= 72, 'Password must be at most 72 UTF-8 bytes');
export const staffCreateSchema = z.object({...staffFields,username:text(80).regex(/^[a-zA-Z0-9_.-]+$/),password:passwordSchema});
export const staffUpdateSchema = z.object({...staffFields,active:z.boolean()});
export const windowsSchema = z.object({windows:z.array(interval).max(1000)});
export const roomSchema = z.object({name:text(80),description:z.string().trim().max(500).default('')});
export const sessionSchema = z.object({
  courseCode:text(40),courseName:text(160),startsAt:stamp,endsAt:stamp,
  requirements:z.array(z.object({roomId:idSchema,requiredCount:z.number().int().min(1).max(100)})).min(1).max(1000)
}).superRefine((v,ctx) => {
  if(v.startsAt>=v.endsAt) ctx.addIssue({code:'custom',path:['endsAt'],message:'End must be later than start'});
  if(new Set(v.requirements.map(r=>r.roomId)).size!==v.requirements.length) ctx.addIssue({code:'custom',path:['requirements'],message:'Each room must appear only once'});
});
export const loginSchema = z.object({username:text(80),password:z.string().min(1).max(128)});
export const generateSchema = z.object({expectedRevision:z.number().int().positive().nullable(),confirmReplace:z.boolean()});
export const reviseSchema = generateSchema.extend({versionId:idSchema});
export const replacementSchema = z.object({staffId:idSchema.nullable(),expectedRevision:z.number().int().positive()});
export const publishSchema = z.object({expectedRevision:z.number().int().positive(),confirmVacancies:z.boolean(),reason:z.string().trim().max(500).optional().default('')});
export const exportSchema = z.object({format:z.enum(['csv','pdf']),staffId:idSchema.optional(),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),roomName:text(80).optional()});
