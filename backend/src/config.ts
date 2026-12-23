import { z } from 'zod';
export type Config = {jwtSecret:string;appOrigin:string;production:boolean;port:number};
export function readConfig(env:NodeJS.ProcessEnv=process.env):Config {
  const value=z.object({JWT_SECRET:z.string().min(32),APP_ORIGIN:z.string().url(),PORT:z.coerce.number().int().min(1).max(65535).default(3001),NODE_ENV:z.string().default('development')}).parse(env);
  return {jwtSecret:value.JWT_SECRET,appOrigin:new URL(value.APP_ORIGIN).origin,production:value.NODE_ENV==='production',port:value.PORT};
}
