/** Disposable test-database + Firebase emulator + physical private-file erasure. Never production. */
import 'reflect-metadata';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parse} from 'dotenv';
import {PrismaClient} from '@prisma/client';
import {ConfigService} from '@nestjs/config';
import {hash} from 'argon2';
import {EnvironmentVariables} from '../../src/config/env.validation';
import {FirebaseAdminService} from '../../src/integrations/firebase/firebase-admin.service';
import {RecordingStorage} from '../../src/integrations/storage/recording-storage';
import {UserDeletionService} from '../../src/modules/user-deletion/user-deletion.service';
import {RecordingsService} from '../../src/modules/recordings/recordings.service';
import {AccessScope} from '../../src/common/access-scope';
import {AuditService} from '../../src/modules/audit/audit.module';
import {AuthService} from '../../src/modules/auth/auth.service';
import {PERMISSIONS as P} from '../../src/common/constants/permissions';
import type {AuthUser} from '../../src/common/auth-user';
const checks:string[]=[];const rowEvidence:{table:string;ids:string[];remaining?:number}[]=[];let phase='configuration';
async function main(){
 const env=parse(readFileSync(resolve(__dirname,'../../.env')));const target=env.TEST_DATABASE_URL;
 assert(target&&target!==env.DATABASE_URL);const url=new URL(target);assert(['localhost','127.0.0.1'].includes(url.hostname)&&url.pathname.endsWith('_test'));
 delete process.env.GOOGLE_APPLICATION_CREDENTIALS;delete process.env.FIREBASE_PRIVATE_KEY;delete process.env.FIREBASE_CLIENT_EMAIL;
 process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9199';
 const config=new ConfigService<EnvironmentVariables,true>({...new EnvironmentVariables(),NODE_ENV:'test',GOOGLE_APPLICATION_CREDENTIALS:'',FIREBASE_CLIENT_EMAIL:'',FIREBASE_PRIVATE_KEY:'',JOBS_IN_PROCESS:false,FIREBASE_PROJECT_ID:'demo-interviewos-recording',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9199',RECORDING_STORAGE_DRIVER:'local',RECORDING_LOCAL_DIR:resolve(__dirname,'../../../recording-artifacts/deletion-verification')});
 const db=new PrismaClient({datasources:{db:{url:target}},log:[]}); const firebase=new FirebaseAdminService(config);const auth=firebase.getAuthClient()!;const storage=new RecordingStorage(config);assert(await storage.ready());
 const make= (store=storage,fb=firebase)=>new UserDeletionService(db as never,fb,store,config);
 const marker=`deletion-fixture-${randomUUID()}`;
 const actorRow=await db.user.create({data:{firebaseUid:`test:${marker}:actor`,email:`${marker}-actor@example.test`,displayName:'Disposable deletion verifier'}});
 const actor={id:actorRow.id,roles:['SUPER_ADMIN'],permissions:new Set(Object.values(P)),candidateId:null} as AuthUser;
 const version=await db.questionSetVersion.findFirstOrThrow({where:{status:'PUBLISHED'},include:{questions:true}});const role=await db.jobRole.findFirstOrThrow();
 const sharedCounts=[await db.question.count(),await db.referenceRubricVersion.count()];
 const unrelated=await db.user.count();
 async function fixture(suffix:string,history=false){
  const uid=`${marker}-${suffix}`;const email=`${uid}@example.test`;await auth.createUser({uid,email,password:'DisposableOnly!782'});
  const user=await db.user.create({data:{firebaseUid:uid,email,displayName:'Disposable fictional candidate',roles:{create:{role:{connect:{code:'CANDIDATE'}}}}}});
  const candidate=await db.candidate.create({data:{userId:user.id,email,fullName:'Disposable fictional candidate',category:'CSR_FRESHER'}});
  const app=await db.application.create({data:{candidateId:candidate.id,jobRoleId:role.id,source:'MANUAL',submittedAt:new Date(),assignedRecruiterId:actor.id}});
  let recordingId:string|undefined,key:string|undefined,answerId:string|undefined;
  if(history){
   const session=await db.interviewSession.create({data:{candidateId:candidate.id,applicationId:app.id,jobRoleId:role.id,questionSetVersionId:version.id,status:'SUBMITTED',expiresAt:new Date(Date.now()+86400000)}});
   const q=version.questions[0]!;const sq=await db.interviewSessionQuestion.create({data:{sessionId:session.id,questionId:q.id,position:1,code:q.code,textSnapshot:q.text,categorySnapshot:q.category,responseSeconds:60}});
   const answer=await db.interviewAnswer.create({data:{sessionId:session.id,sessionQuestionId:sq.id,questionCode:q.code,questionSetVersionId:version.id,questionTextSnapshot:q.text,categorySnapshot:q.category,transcript:'Fictional deletion evidence',source:'TYPED_FALLBACK',responseDurationSec:4,confirmedAt:new Date(),transcripts:{create:{kind:'CONFIRMED',text:'Fictional deletion evidence'}}}});answerId=answer.id;
   await db.interviewProgressEvent.create({data:{sessionId:session.id,type:'SUBMITTED'}});
   const consent=await db.interviewConsent.create({data:{sessionId:session.id,candidateId:candidate.id,consentVersion:'fixture',policyReference:'fixture',screenGranted:true,cameraGranted:true,microphoneGranted:true}});
   recordingId=randomUUID();key=`interviews/${session.id}/${recordingId}.webm`;const upload=await storage.begin(key,'video/webm');
   const bytes=Buffer.from('Fictional private media; not a real recording');const signed=new URL(await storage.partUrl(key,upload,1,bytes.length,undefined,recordingId));await storage.writeLocalPart(recordingId,upload,1,bytes.length,signed.searchParams.get('exp')!,signed.searchParams.get('sig')!,bytes);
   const parts=await storage.parts(key,upload);await storage.complete(key,upload,parts);assert(await storage.head(key));
   await db.interviewRecording.create({data:{id:recordingId,sessionId:session.id,candidateId:candidate.id,consentId:consent.id,clientId:randomUUID(),objectKey:key,uploadId:upload,contentType:'video/webm',status:'UPLOADED',policyReference:'fixture',cameraConsent:true,systemAudioConsent:false,displaySurface:'browser',retentionUntil:new Date(Date.now()+86400000),segments:{create:{partNumber:1,sizeBytes:bytes.length,etag:parts[0]!.etag}}}});
   await db.interviewSessionEvent.create({data:{id:randomUUID(),sessionId:session.id,recordingId,type:'TAB_HIDDEN',occurredAt:new Date(),captureState:'RECORDING'}});
   const report=await db.assessmentReport.create({data:{sessionId:session.id,status:'COMPLETED',summary:'Fictional report',criteria:{create:{code:'fixture',label:'Fixture',position:1}},observations:{create:{kind:'QUESTION',text:'Fictional finding'}}}});
   await db.assessmentCorrection.create({data:{reportId:report.id,actorUserId:actor.id,note:'Fictional correction'}});await db.lLMRequestUsage.create({data:{reportId:report.id,model:'fictional-no-provider-call',purpose:'fixture',attempt:1,status:'COMPLETED'}});
   await db.hrReview.create({data:{applicationId:app.id,interviewSessionId:session.id,reviewerId:actor.id}});await db.hrRemark.create({data:{applicationId:app.id,authorId:actor.id,body:'Fictional HR note'}});await db.recruitmentEvent.create({data:{applicationId:app.id,type:'INTERVIEW_SUBMITTED'}});
   await db.notification.create({data:{recipientId:actor.id,type:'INTERVIEW_COMPLETED',title:'Fixture',message:'Fictional',entityType:'answer',entityId:answer.id}});await db.auditLog.create({data:{action:'fixture',entityType:'answer',entityId:answer.id,summary:{fictional:true}}});await db.integrationReference.create({data:{system:'fixture',entityType:'answer',entityId:answer.id,externalId:randomUUID()}});
  }
  return {user,candidate,app,uid,key,recordingId,answerId};
 }
 try {
  phase='history fixture';const f=await fixture('history',true);const svc=make();const preview=await svc.preview(f.user.id,actor);assert.equal(preview.counts.answers,1);assert.equal(preview.counts.recordings,1);
  await assert.rejects(svc.request(f.user.id,{confirm:true,confirmation:'delete',previewToken:preview.previewToken},actor));
  await assert.rejects(svc.preview(f.user.id,{...actor,id:randomUUID(),roles:['HR_MANAGER'],permissions:new Set([P.CANDIDATES_DELETE])}));
  await assert.rejects(svc.preview(f.user.id,{...actor,roles:['RECRUITER'],permissions:new Set([P.CANDIDATES_WRITE])}));
  assert.equal((await svc.preview(f.user.id,{...actor,roles:['HR_MANAGER'],permissions:new Set([P.CANDIDATES_DELETE])})).canDirectDelete,true);
  await db.systemSetting.create({data:{key:`deletion-hold:${f.user.id}`,value:true}});assert.equal((await svc.preview(f.user.id,actor)).canDirectDelete,false);await db.systemSetting.delete({where:{key:`deletion-hold:${f.user.id}`}});
  checks.push('typed confirmation, assigned-HR scope, recruiter denial, retention hold');
  const oldLink=new URL(await storage.playback(f.key!,undefined,f.recordingId));
  phase='request and concurrent duplicate';const dto={confirm:true,confirmation:'DELETE',previewToken:preview.previewToken};const jobs=await Promise.all([svc.request(f.user.id,dto,actor),svc.request(f.user.id,dto,actor)]);assert.equal(jobs[0]!.operationId,jobs[1]!.operationId);assert.equal(jobs[0]!.deleted,false);assert.equal((await db.user.findUniqueOrThrow({where:{id:f.user.id}})).status,'DISABLED');
  const manifest=(await db.userDeletionJob.findUniqueOrThrow({where:{id:jobs[0]!.operationId}})).entityIds as string[];
  const tables=['users','candidates','applications','interview_sessions','interview_session_questions','interview_answers','interview_transcripts','interview_progress_events','interview_consents','interview_recordings','recording_segments','interview_session_events','assessment_reports','assessment_criteria','assessment_observations','assessment_corrections','llm_request_usage','hr_reviews','hr_remarks','recruitment_events'];
  for(const table of tables){const found=await db.$queryRawUnsafe<{id:string}[]>(`SELECT id FROM "${table}" WHERE id=ANY($1::uuid[])`,manifest);rowEvidence.push({table,ids:found.map(r=>r.id)});}
  const mediaService=new RecordingsService(db as never,config,storage,new AccessScope(config),new AuditService(db as never));await assert.rejects(mediaService.streamLocal(f.recordingId!,oldLink.searchParams.get('exp')!,oldLink.searchParams.get('sig')!),{code:'RESOURCE_NOT_FOUND'});checks.push('previously issued playback link rejected immediately after confirmed deletion');
  const resolveAuth=new AuthService(db as never,config,{} as never);await assert.rejects(resolveAuth.resolve({uid:f.uid,email:f.user.email,emailVerified:true,name:null,signInProvider:'password'}),{code:'ACCOUNT_DISABLED'});
  checks.push('concurrent idempotence, immediate access revocation, token reprovision blocked');
  phase='injected storage outage';let failStorage=true;const broken=new Proxy(storage,{get:(obj,key)=>key==='remove'?async(k:string)=>{if(failStorage)throw Error('injected storage outage');return obj.remove(k)}:typeof Reflect.get(obj,key)==='function'?Reflect.get(obj,key).bind(obj):Reflect.get(obj,key)});
  await make(broken).runOnce();let state=await svc.status(jobs[0]!.operationId,actor);assert.equal(state.state,'RETRY_REQUIRED');assert.equal(state.firebaseDeleted,true);assert.equal(state.storageDeleted,false);assert(await db.user.findUnique({where:{id:f.user.id}}));await assert.rejects(auth.getUser(f.uid),{code:'auth/user-not-found'});
  failStorage=false;await db.userDeletionJob.update({where:{id:state.operationId},data:{nextAttemptAt:new Date(0)}});await make().runOnce();state=await svc.status(state.operationId,actor);assert.equal(state.state,'COMPLETED');assert.equal(await db.user.count({where:{id:f.user.id}}),0);assert.equal(await db.candidate.count({where:{id:f.candidate.id}}),0);assert.equal(await storage.head(f.key!),null);assert.equal(await db.notification.count({where:{entityId:f.answerId}}),0);assert.equal(await db.auditLog.count({where:{entityId:f.answerId}}),0);assert.equal(await db.integrationReference.count({where:{entityId:f.answerId}}),0);
  for(const evidence of rowEvidence){evidence.remaining=Number((await db.$queryRawUnsafe<{n:bigint}[]>(`SELECT count(*) AS n FROM "${evidence.table}" WHERE id=ANY($1::uuid[])`,evidence.ids))[0]!.n);assert.equal(evidence.remaining,0);}
  assert.equal((await svc.request(f.user.id,dto,actor)).state,'COMPLETED');await auth.createUser({uid:f.uid,email:f.user.email!});assert.equal((await svc.request(f.user.id,dto,actor)).state,'COMPLETED');assert(await auth.getUser(f.uid));await auth.deleteUser(f.uid);checks.push('stale repeated request never deletes a recreated Firebase identity');
  checks.push('real emulator UID removed, physical media removed, PostgreSQL graph removed, indirect references removed, restart resumes checkpoint, duplicate completion safe');
  phase='Firebase outage and bounded retry';const failed=await fixture('retry');const p=await svc.preview(failed.user.id,actor);const j=await svc.request(failed.user.id,{confirm:true,confirmation:'DELETE',previewToken:p.previewToken},actor);
  const unavailable={getAuthClient:()=>null} as unknown as FirebaseAdminService;
  for(let i=0;i<5;i++){await db.userDeletionJob.update({where:{id:j.operationId},data:{nextAttemptAt:new Date(0)}});await make(storage,unavailable).runOnce();}
  const partial=await svc.status(j.operationId,actor);assert.equal(partial.state,'PARTIALLY_FAILED');assert.equal(partial.attempts,5);assert(await auth.getUser(failed.uid));assert(await db.user.findUnique({where:{id:failed.user.id}}));await svc.retry(j.operationId,actor);await make().runOnce();assert.equal((await svc.status(j.operationId,actor)).state,'COMPLETED');checks.push('Firebase outage never reports success; 5-attempt bound; explicit retry after restart succeeds');
  phase='database failure after external cleanup';
  const dbFail=await fixture('database');const dp=await svc.preview(dbFail.user.id,actor);const dj=await svc.request(dbFail.user.id,{confirm:true,confirmation:'DELETE',previewToken:dp.previewToken},actor);
  let transactions=0;const brokenDb=new Proxy(db,{get:(obj,key)=>key==='$transaction'?async(...args:unknown[])=>{if(++transactions===2)throw Error('injected transaction outage');return (obj.$transaction as unknown as (...values:unknown[])=>Promise<unknown>).apply(obj,args)}:Reflect.get(obj,key)});
  await new UserDeletionService(brokenDb as never,firebase,storage,config).runOnce();assert.equal((await svc.status(dj.operationId,actor)).state,'RETRY_REQUIRED');assert(await db.user.findUnique({where:{id:dbFail.user.id}}));await assert.rejects(auth.getUser(dbFail.uid),{code:'auth/user-not-found'});
  await db.userDeletionJob.update({where:{id:dj.operationId},data:{nextAttemptAt:new Date(0)}});await make().runOnce();assert.equal((await svc.status(dj.operationId,actor)).state,'COMPLETED');checks.push('database failure after Firebase cleanup remains pending and resumes without duplicates');
  phase='identity mismatch';const mismatch=await fixture('identity');const mp=await svc.preview(mismatch.user.id,actor);const mj=await svc.request(mismatch.user.id,{confirm:true,confirmation:'DELETE',previewToken:mp.previewToken},actor);
  const expected=(await db.userDeletionJob.findUniqueOrThrow({where:{id:mj.operationId}})).firebaseCreatedAt;await db.userDeletionJob.update({where:{id:mj.operationId},data:{firebaseCreatedAt:'different-identity-generation'}});await make().runOnce();assert.equal((await svc.status(mj.operationId,actor)).failureCode,'FIREBASE_IDENTITY_CHANGED');assert(await auth.getUser(mismatch.uid));await db.userDeletionJob.update({where:{id:mj.operationId},data:{firebaseCreatedAt:expected,nextAttemptAt:new Date(0)}});await make().runOnce();assert.equal((await svc.status(mj.operationId,actor)).state,'COMPLETED');checks.push('changed Firebase identity generation is never deleted');
  phase='protected and staff accounts';assert.equal((await svc.preview(actor.id,actor)).canDirectDelete,false);
  const staff=await db.user.create({data:{firebaseUid:`admin-local:${marker}:staff`,email:`${marker}-staff@example.test`,roles:{create:{role:{connect:{code:'REVIEWER'}}}}}});
  await db.adminCredential.create({data:{userId:actor.id,email:actorRow.email!,passwordHash:await hash('DisposableAdmin!782'),mustChangePassword:false}});
  await db.adminCredential.create({data:{userId:staff.id,email:staff.email!,passwordHash:await hash('DisposableStaff!782')}});
  const staffPreview=await svc.preview(staff.id,actor);assert(staffPreview.requiresPassword);
  await assert.rejects(svc.request(staff.id,{confirm:true,confirmation:'DELETE',previewToken:staffPreview.previewToken,password:'wrong'},actor));
  const sj=await svc.request(staff.id,{confirm:true,confirmation:'DELETE',previewToken:staffPreview.previewToken,password:'DisposableAdmin!782'},actor);await make().runOnce();assert.equal((await svc.status(sj.operationId,actor)).state,'COMPLETED');assert.equal(await db.adminCredential.count({where:{userId:staff.id}}),0);
  checks.push('self deletion blocked, staff fresh-password check, local credentials removed');
  assert.deepEqual([await db.question.count(),await db.referenceRubricVersion.count()],sharedCounts);assert.equal(await db.user.count(),unrelated);checks.push('unrelated users and shared question/rubric counts unchanged');
  const result={status:'passed',testDatabaseOnly:true,firebase:'local emulator',storage:'real private local files',checks,rows:rowEvidence,firebaseUid:f.uid,firebaseStatus:'auth/user-not-found',storageObject:{key:f.key,head:null},operationId:jobs[0]!.operationId};writeFileSync(resolve(__dirname,'../../../tmp/permanent-deletion-verification.json'),JSON.stringify(result,null,2));process.stdout.write(JSON.stringify({...result,rows:rowEvidence.map(r=>({table:r.table,removed:r.ids.length,remaining:r.remaining}))})+"\n");
 } finally {await db.adminCredential.deleteMany({where:{userId:actor.id}});await db.user.delete({where:{id:actor.id}});await db.$disconnect();}
}
void main().catch(e=>{console.error(JSON.stringify({status:'failed',phase,error:e instanceof Error?e.message.slice(0,250):'unknown'}));process.exitCode=1});
