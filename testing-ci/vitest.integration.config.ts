import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['testing-ci/tests/**/*.integration.test.ts','database/tests/**/*.integration.test.ts'],fileParallelism:false,maxWorkers:1,testTimeout:30000,hookTimeout:30000}});
