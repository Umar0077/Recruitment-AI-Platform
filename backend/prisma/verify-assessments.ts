import "reflect-metadata";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import type { Findings } from "../src/modules/assessment/contracts";
import assert from "node:assert/strict";
import { AssessmentsController } from "../src/modules/recruitment/recruitment.module";
import { AccessScope } from "../src/common/access-scope";
import { ConfigService } from "@nestjs/config";
import { validateEnv, EnvironmentVariables } from "../src/config/env.validation";
import type { PrismaService } from "../src/database/prisma.service";
import type { AuthUser } from "../src/common/auth-user";
import { PERMISSIONS } from "../src/common/constants/permissions";
const db = new PrismaClient();
async function main() {
 const reports = await db.assessmentReport.findMany({include:{requests:{select:{status:true,httpStatus:true,latencyMs:true,attempt:true,inputTokens:true,outputTokens:true}},session:{select:{status:true,candidate:{select:{deletedAt:true}},questions:{select:{code:true}},answers:{select:{id:true,confirmed:true}}}}}});
 const config = new ConfigService<EnvironmentVariables,true>(validateEnv(process.env));
 const api = new AssessmentsController(db as PrismaService, new AccessScope(config));
 const user: AuthUser = { id: "verification", firebaseUid: "verification", email: null, displayName: null, providers: [], roles: ["HR_MANAGER"], permissions: new Set([PERMISSIONS.ASSESSMENTS_READ]), candidateId: null };
 for (const report of reports.filter(r => r.status === "COMPLETED" && !r.session.candidate.deletedAt)) {
  const first = await api.get(report.id, { user }); const refreshed = await api.get(report.id, { user: { ...user, roles: ["SUPER_ADMIN"] } });
  assert.deepEqual(first.findings, refreshed.findings); assert.deepEqual(first.findings, report.findings);
  assert.equal(first.overallAnalysis.questionsEvaluated, 4);
 }
 console.log("Persisted Admin/HR controller reread verified (service-level; no browser login simulation)");
 console.log(JSON.stringify(reports.map(r=>({id:r.id,status:r.status,phase:r.phase,model:r.model,generatedAt:r.generatedAt,sessionStatus:r.session.status,deleted:!!r.session.candidate.deletedAt,answers:r.session.answers.length,questions:r.session.questions.map(q=>q.code),requests:r.requests,metrics:(r.findings as unknown as Findings)?.questions?.map(q=>({questionId:q.questionId,relevanceScore:q.relevanceScore,accuracyScore:q.accuracyScore,completeness:q.completenessStatus}))})),null,2));
}
main().catch(()=>{console.error("Read-only verification failed");process.exitCode=1;}).finally(()=>db.$disconnect());
