import "reflect-metadata";
import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../src/database/prisma.service";
import { validateEnv, EnvironmentVariables } from "../src/config/env.validation";
import { InterviewsService } from "../src/modules/interviews/interviews.service";
import { AssessmentService } from "../src/modules/assessment/assessment.service";
import { OpenRouterService } from "../src/modules/assessment/openrouter.service";
import { AuditService } from "../src/modules/audit/audit.module";
import { NotificationsService } from "../src/modules/notifications/notifications.module";
import { AccessScope } from "../src/common/access-scope";
import { PERMISSIONS } from "../src/common/constants/permissions";
import type { AuthUser } from "../src/common/auth-user";
const db = new PrismaService();
const rollback = new Error("ROLLBACK_FICTIONAL_FIXTURE");
async function main() {
 const config = new ConfigService<EnvironmentVariables,true>(validateEnv(process.env));
 await db.$transaction(async tx => {
  const scoped = new Proxy(tx, { get(target, key) { if(key === "$transaction") return async (fn: (client: typeof tx)=>unknown) => fn(tx); return Reflect.get(target,key); } }) as unknown as PrismaService;
  const role = await tx.jobRole.findUniqueOrThrow({where:{code:"FE-CLOSER"},include:{defaultQuestionSet:{include:{activeVersion:{include:{questions:{orderBy:{position:"asc"}}}}}}}});
  const version=role.defaultQuestionSet!.activeVersion!; assert.equal(version.questions.length,4);
  const user=await tx.user.create({data:{firebaseUid:`fictional-assessment-${randomUUID()}`}});
  const candidate=await tx.candidate.create({data:{userId:user.id,fullName:"Fictional assessment integration fixture",category:role.track,isSample:true}});
  const application=await tx.application.create({data:{candidateId:candidate.id,jobRoleId:role.id,submittedAt:new Date()}});
  const session=await tx.interviewSession.create({data:{candidateId:candidate.id,applicationId:application.id,jobRoleId:role.id,questionSetVersionId:version.id,status:"COMPLETED",expiresAt:new Date(Date.now()+3600000),isSample:true}});
  const answers=["I worked on a fictional FE campaign for one year. I explained offers, answered questions and confirmed customer understanding.","In this fictional example I closed twenty leads monthly. Listening and follow-up helped, but these numbers are self-reported.","I would ask what concerns the customer, explain the terms clearly, avoid pressure, and let them decide whether to proceed.","I ask about needs, explain the offer and its limitations, check understanding and consent, and confirm the agreed next steps. I would consult the applicable policy rather than invent compliance rules."];
  for (const [i,q] of version.questions.entries()) {
   const sq=await tx.interviewSessionQuestion.create({data:{sessionId:session.id,questionId:q.id,position:q.position,code:q.code,textSnapshot:q.text,categorySnapshot:q.category,responseSeconds:q.responseSeconds}});
   await tx.interviewAnswer.create({data:{sessionId:session.id,sessionQuestionId:sq.id,questionCode:q.code,questionSetVersionId:version.id,questionTextSnapshot:q.text,categorySnapshot:q.category,transcript:answers[i],source:"TYPED_FALLBACK",responseDurationSec:30,confirmedAt:new Date()}});
  }
  const principal: AuthUser={id:user.id,firebaseUid:user.firebaseUid,email:null,displayName:null,providers:[],roles:["CANDIDATE"],permissions:new Set([PERMISSIONS.INTERVIEWS_TAKE]),candidateId:candidate.id};
  const interviews=new InterviewsService(scoped,config,new AuditService(scoped),new NotificationsService(scoped),new AccessScope(config));
  await interviews.submit(session.id,{user:principal}); await interviews.submit(session.id,{user:principal});
  const report=await tx.assessmentReport.findFirstOrThrow({where:{sessionId:session.id}}); assert.equal(report.status,"PENDING"); assert.equal(await tx.assessmentReport.count({where:{sessionId:session.id}}),1);
  const worker=new AssessmentService(scoped,new OpenRouterService(scoped,config),config);
  await worker.runOnce();
  const saved=await tx.assessmentReport.findUniqueOrThrow({where:{id:report.id},include:{criteria:true,requests:true}});
  assert.equal(saved.status,"COMPLETED",saved.failureReason ?? "not complete"); assert.equal(saved.criteria.length,4); assert.equal(saved.requests.filter(r=>r.status==="SUCCEEDED").length,1);
  const reread=await tx.assessmentReport.findUniqueOrThrow({where:{id:report.id}}); assert.deepEqual(reread.findings,saved.findings);
  console.log(JSON.stringify({newInterview:"passed",actualConfirmedAnswers:4,actualQuestionReferences:4,submissionIdempotency:true,realNlp:true,realProvider:true,savedFindings:4,status:saved.status,fixture:"rolled back after verification"}));
  throw rollback;
 },{timeout:180000});
}
main().catch(error=>{if(error!==rollback){console.error("New interview verification failed:",error instanceof assert.AssertionError ? error.message : "controlled diagnostic unavailable");process.exitCode=1;}}).finally(()=>db.$disconnect());
