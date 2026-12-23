import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {createRequire} from 'node:module';
import pg from 'pg';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const raw=process.env.TEST_DATABASE_URL;
if(!raw)throw new Error('Set TEST_DATABASE_URL to a disposable local PostgreSQL database with test in its name');
const url=new URL(raw);
if(!['localhost','127.0.0.1','postgres-test'].includes(url.hostname)||!/^\/[a-z0-9_]*test[a-z0-9_]*$/i.test(url.pathname))throw new Error('Integration tests require a local database containing test in its name; hosted targets are refused');
const schema='test_'+randomBytes(8).toString('hex');
const connection=new pg.Client({connectionString:raw});
await connection.connect();
await connection.query(`CREATE SCHEMA "${schema}"`);
url.searchParams.set('schema',schema);
const env={...process.env,NODE_ENV:'test',TEST_DATABASE_URL:url.toString(),DATABASE_URL:url.toString(),DIRECT_URL:url.toString()};
const databaseRequire=createRequire(path.join(root,'database/package.json'));
const bin=name=>name==='prisma'?path.join(path.dirname(databaseRequire.resolve('prisma/package.json')),'build/index.js'):path.join(root,'node_modules/vitest/vitest.mjs');
let result=1;
try{
  const migration=spawnSync(process.execPath,[bin('prisma'),'migrate','deploy'],{cwd:path.join(root,'database'),env,stdio:'inherit',windowsHide:true});
  if(migration.status!==0)throw new Error('Test schema migration failed');
  const tests=spawnSync(process.execPath,[bin('vitest'),'run','--config','testing-ci/vitest.integration.config.ts'],{cwd:root,env,stdio:'inherit',windowsHide:true});
  result=tests.status??1;
}finally{
  // This name is generated here, restricted to a test-only database, never supplied by a caller.
  await connection.query(`DROP SCHEMA "${schema}" CASCADE`);
  await connection.end();
}
process.exitCode=result;
