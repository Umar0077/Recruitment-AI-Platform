import "reflect-metadata";
import "dotenv/config";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { PrismaService } from "../src/database/prisma.service";
import { ConfigService } from "@nestjs/config";
import { validateEnv, EnvironmentVariables } from "../src/config/env.validation";
import { AssessmentService } from "../src/modules/assessment/assessment.service";
import { OpenRouterService } from "../src/modules/assessment/openrouter.service";
const db = new PrismaService();
async function main() {
  const sessions = await db.interviewSession.findMany({ where: { status: "SUBMITTED", candidate: { deletedAt: null } }, include: { assessments: { orderBy: { version: "desc" } }, questions: true, answers: true } });
  const eligible = sessions.filter(s => !s.assessments.some(r => r.status === "COMPLETED") && s.questions.length > 0 && s.questions.every(q => s.answers.some(a => a.sessionQuestionId === q.id && a.confirmed)));
  console.log(JSON.stringify({ submitted: sessions.length, eligible: eligible.length, skipped: sessions.length - eligible.length }));
  if (!process.argv.includes("--apply")) return;
  // Full consistent logical data backup. No migration or destructive restore is performed.
  const backup = await db.$transaction(async tx => {
    const tables = await tx.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename`;
    const data: Record<string, unknown> = {};
    for (const { tablename } of tables) data[tablename] = await tx.$queryRawUnsafe(`SELECT row_to_json(t) AS row FROM "${tablename.replaceAll('"', '""')}" t`);
    return data;
  }, { isolationLevel: "RepeatableRead", timeout: 60000 });
  const dir = resolve("../database/backups"); mkdirSync(dir, { recursive: true });
  const file = resolve(dir, `assessment-before-${Date.now()}.json`);
  writeFileSync(file, JSON.stringify({ format: "postgres-public-data-v1", tables: backup }));
  JSON.parse(readFileSync(file, "utf8"));
  console.log(JSON.stringify({ backup: file, sha256: createHash("sha256").update(readFileSync(file)).digest("hex"), tables: Object.keys(backup).length }));
  const config = new ConfigService<EnvironmentVariables, true>(validateEnv(process.env));
  const service = new AssessmentService(db, new OpenRouterService(db, config), config);
  let queued = 0, retried = 0;
  for (const session of eligible) {
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM interview_sessions WHERE id=${session.id}::uuid FOR UPDATE`;
      const reports = await tx.assessmentReport.findMany({ where: { sessionId: session.id }, orderBy: { version: "desc" } });
      if (reports.some(r => r.status === "COMPLETED" || r.status === "PROCESSING")) return;
      const latest = reports[0];
      if (latest?.status === "FAILED" && !process.argv.includes("--retry-failed")) return;
      if (latest) await tx.assessmentReport.update({ where: { id: latest.id }, data: { status: "PENDING", phase: "QUEUED", nextAttemptAt: null, failureReason: null } });
      else await tx.assessmentReport.upsert({ where: { sessionId_version: { sessionId: session.id, version: 1 } }, create: { sessionId: session.id, version: 1, phase: "QUEUED" }, update: {} });
      queued++;
      if (latest?.status === "FAILED") retried++;
    });
  }
  if (process.argv.includes("--drain")) for (let i = 0; i < eligible.length * 3; i++) await service.runOnce();
  const reports = await db.assessmentReport.findMany({ where: { sessionId: { in: eligible.map(s => s.id) } }, select: { id: true, status: true, failureReason: true, nextAttemptAt: true, findings: true, nlp: true, sessionId: true } });
  console.log(JSON.stringify({ queued, retried, skipped: sessions.length - queued, completed: reports.filter(r => r.status === "COMPLETED").length, failed: reports.filter(r => r.status === "FAILED").length, retryable: reports.filter(r => r.status === "PENDING").length, reports: reports.map(({ findings, nlp, ...r }) => ({ ...r, findingsCount: (findings as { questions?: unknown[] } | null)?.questions?.length ?? 0, nlpCount: Array.isArray(nlp) ? nlp.length : 0 })) }));
}
main().catch(() => { console.error("Backfill failed; details suppressed to protect candidate data."); process.exitCode = 1; }).finally(() => db.$disconnect());
