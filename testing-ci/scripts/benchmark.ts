import {performance} from 'node:perf_hooks';
import {allocate} from '../../backend/src/domain/allocation.js';
import {staff,requirements} from '../fixtures/benchmark.js';
const start=performance.now();
const result=allocate(staff,requirements);
const milliseconds=performance.now()-start;
const vacancies=result.filter(a=>!a.staffId).length;
console.log(JSON.stringify({node:process.version,staff:50,examSessions:100,roomRequirements:150,assigned:result.length-vacancies,vacancies,milliseconds:Number(milliseconds.toFixed(2)),targetMilliseconds:5000},null,2));
if(vacancies||milliseconds>=5000)process.exitCode=1;
