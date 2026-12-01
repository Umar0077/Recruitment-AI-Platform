/** Isolated recording verification services; never changes real-applicant .env files. */
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { readFileSync } = require('node:fs');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const root = resolve(__dirname,'..'), backend=resolve(root,'backend'), frontend=resolve(root,'frontend');
const requireBackend=createRequire(resolve(backend,'package.json'));
const {parse}=requireBackend('dotenv');
const runtime=resolve(root,'infrastructure/recording-lab/runtime');
const kind=process.argv[2];
let cwd,args,env={...process.env};
if(kind==='backend'||kind==='backend-voice') {
 const values=parse(readFileSync(resolve(runtime,'backend.env')));
 const target=parse(readFileSync(resolve(backend,'.env'))).TEST_DATABASE_URL;
 if(!target || !new URL(target).pathname.endsWith('_test')) throw Error('Isolated test database required');
 if(kind==='backend-voice'){const actual=parse(readFileSync(resolve(backend,'.env')));values.DEEPGRAM_API_KEY=actual.DEEPGRAM_API_KEY;values.DEEPGRAM_STT_ENABLED='true';}
 values.DATABASE_URL=target; values.RECORDING_MODE='approved';
 Object.assign(env,values,{NODE_ENV:'test',RECORDING_STORAGE_DRIVER:'local',RECORDING_S3_CORS_MODE:'bucket',RECORDING_LOCAL_DIR:resolve(root,'recording-artifacts/verification-lab'),RECORDING_SIGNING_SECRET:randomBytes(32).toString('hex'),JOBS_IN_PROCESS:'false',AI_ASSESSMENT_ENABLED:'false',AI_ASSESSMENT_MODE:'disabled',OPENROUTER_API_KEY:''});
 cwd=backend; args=['dist/main.js'];
} else if(kind==='frontend'||kind==='frontend-qa') {
 Object.assign(env,parse(readFileSync(resolve(runtime,'frontend.env')))); cwd=frontend; args=['node_modules/next/dist/bin/next','dev',...(kind==='frontend-qa'?['--turbo']:[]),'--hostname','127.0.0.1','--port','3100'];
} else if(kind==='emulator') {
 cwd=resolve(root,'infrastructure/recording-lab');args=[resolve(root,'infrastructure/firebase/node_modules/firebase-tools/lib/bin/firebase.js'),'emulators:start','--only','auth','--project','demo-interviewos-recording'];
} else throw Error('Expected backend, frontend or emulator');
const child=spawn(process.execPath,args,{cwd,env,windowsHide:true,stdio:'inherit'});
process.on('SIGINT',()=>child.kill());process.on('SIGTERM',()=>child.kill());child.on('exit',code=>process.exit(code??1));
