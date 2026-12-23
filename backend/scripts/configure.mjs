import {readFile,writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
let template=await readFile(path.join(root,'.env.example'),'utf8');
for(const key of ['JWT_SECRET','SEED_COORDINATOR_PASSWORD','SEED_STAFF_PASSWORD'])template=template.replace(new RegExp(`^${key}=$`,'m'),`${key}=${randomBytes(24).toString('base64url')}`);
try{
  await writeFile(path.join(root,'.env'),template,{flag:'wx',mode:0o600});
  console.log('Created .env with generated local secrets. Open it to see the coordinator password and configure database connections.');
}catch(error){
  if(error.code==='EEXIST')console.log('.env already exists; preserved without changes.');
  else throw error;
}
