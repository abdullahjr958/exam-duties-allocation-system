import { describe,it,expect,afterAll } from 'vitest';
import request from 'supertest';
import { createDatabase } from '@exam/database';
import { createApp } from '../src/app.js';
const db=createDatabase('postgresql://test:test@127.0.0.1:59999/exam_test');
const app=createApp({db,config:{jwtSecret:'test-secret-that-is-at-least-32-characters',appOrigin:'http://localhost:5173',production:false,port:3001}});
afterAll(()=>db.$disconnect());
describe('HTTP security boundary without database access',()=>{
  it('returns a safe liveness response',async()=>{expect((await request(app).get('/api/health')).body).toEqual({data:{status:'ok'}});});
  it('requires authentication for protected data',async()=>{expect((await request(app).get('/api/staff')).status).toBe(401);});
  it('rejects mutating requests without the CSRF header',async()=>{expect((await request(app).post('/api/auth/logout').send({})).status).toBe(403);});
  it('rejects cross-origin mutation even with the custom header',async()=>{expect((await request(app).post('/api/auth/login').set('Origin','https://other.example').set('X-Requested-With','ExamDuties').send({username:'u',password:'p'})).status).toBe(403);});
  it('validates login input without exposing details',async()=>{
    const response=await request(app).post('/api/auth/login').set('X-Requested-With','ExamDuties').send({username:'',password:''});
    expect(response.status).toBe(400);expect(response.body.error.code).toBe('VALIDATION');expect(response.body).not.toHaveProperty('stack');
  });
  it('returns JSON for unknown API routes',async()=>{const response=await request(app).get('/api/missing');expect(response.status).toBe(404);expect(response.body.error.code).toBe('NOT_FOUND');});
});
