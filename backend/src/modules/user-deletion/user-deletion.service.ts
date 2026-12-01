import { Injectable, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { verify } from 'argon2';
import { Prisma, type UserDeletionJob } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import type { AuthUser } from '../../common/auth-user';
import { conflict, forbidden, notFound } from '../../common/errors';
import type { EnvironmentVariables } from '../../config/env.validation';
import { FirebaseAdminService, isRealFirebaseUid } from '../../integrations/firebase/firebase-admin.service';
import { RecordingStorage } from '../../integrations/storage/recording-storage';
import { PERMISSIONS as P } from '../../common/constants/permissions';
const json = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
export const firebaseDeletionHash = (uid: string) => createHash('sha256').update(uid).digest('hex');
type ObjectRef = { key: string; uploadId?: string | null; removed?: boolean; unsupported?: boolean };
export interface DeletionConfirmation { confirm: boolean; confirmation?: string; previewToken?: string; password?: string; reason?: string }
const fail = (code: string): never => { throw new Error(code); };

@Injectable()
export class UserDeletionService implements OnApplicationBootstrap, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;
  constructor(private readonly db: PrismaService, private readonly firebase: FirebaseAdminService, private readonly storage: RecordingStorage, private readonly config: ConfigService<EnvironmentVariables, true>) {}
  onApplicationBootstrap() {
    if (this.config.get('JOBS_IN_PROCESS', { infer: true }) && this.config.get('NODE_ENV', { infer: true }) !== 'test') {
      this.timer = setInterval(() => { void this.runOnce().catch(() => undefined); }, 10000); this.timer.unref();
    }
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }
  private async authorized(id: string, actor: AuthUser, tx: Prisma.TransactionClient = this.db) {
    const user = await tx.user.findUnique({ where: { id }, include: { roles: { include: { role: true } }, candidate: { include: { applications: { select: { id: true, assignedRecruiterId: true } } } }, adminCredential: { select: { id: true } } } });
    if (!user) throw notFound('User');
    const roles = user.roles.map(r => r.role.code);
    const candidateOnly = !!user.candidate && roles.every(r => r === 'CANDIDATE');
    const superAdmin = actor.roles.includes('SUPER_ADMIN');
    if (candidateOnly) {
      if (!superAdmin && (!actor.permissions.has(P.CANDIDATES_DELETE) || !user.candidate!.applications.length || user.candidate!.applications.some(a => a.assignedRecruiterId !== actor.id))) throw forbidden('Permanent deletion is limited to candidates assigned to you.');
    } else if (!superAdmin || !actor.permissions.has(P.USERS_DELETE_STAFF)) throw forbidden('Staff deletion requires explicit Super Admin staff-deletion permission.');
    return { user, roles, candidateOnly };
  }
  private async impact(id: string, actor: AuthUser, tx: Prisma.TransactionClient = this.db) {
    const { user, roles, candidateOnly } = await this.authorized(id, actor, tx);
    const candidateId = user.candidate?.id;
    const sessions = candidateId ? await tx.interviewSession.findMany({ where: { candidateId }, select: { id: true, status: true } }) : [];
    const sessionIds = sessions.map(s => s.id);
    const recordings = await tx.interviewRecording.findMany({ where: { sessionId: { in: sessionIds } }, select: { id: true, objectKey: true, uploadId: true } });
    const media = candidateId ? await tx.mediaAsset.findMany({ where: { OR: [{ candidateId }, { sessionId: { in: sessionIds } }] }, select: { id: true, bucket: true, objectKey: true } }) : [];
    const reports = await tx.assessmentReport.findMany({ where: { sessionId: { in: sessionIds } }, select: { id: true } });
    const counts = { applications: user.candidate?.applications.length ?? 0, interviews: sessions.length, completedInterviews: sessions.filter(s => ['SUBMITTED','COMPLETED'].includes(s.status)).length,
      answers: await tx.interviewAnswer.count({ where: { sessionId: { in: sessionIds } } }), recordings: recordings.length, media: media.length,
      assessments: reports.length, hrReviews: candidateId ? await tx.hrReview.count({ where: { application: { candidateId } } }) : 0 };
    const hold = await tx.systemSetting.findUnique({ where: { key: `deletion-hold:${id}` } });
    const blockers: string[] = [];
    if (actor.id === id) blockers.push('Self-deletion is not permitted through staff administration.');
    if (roles.includes('SUPER_ADMIN')) blockers.push('Super Admin accounts are protected, including the last Super Admin.');
    if (hold?.value === true) blockers.push('An account retention hold prevents deletion.');
    const objects: ObjectRef[] = [...recordings.map(r => ({ key: r.objectKey, uploadId: r.uploadId })), ...media.map(m => ({ key: m.objectKey, unsupported: this.storage.storageDriver !== 's3' || m.bucket !== this.config.get('RECORDING_S3_BUCKET', { infer: true }) }))];
    if (objects.some(o => o.unsupported)) blockers.push('A media asset uses storage not configured for verified deletion. Configure its storage before deletion.');
    const children = await Promise.all([
      tx.interviewSessionQuestion.findMany({where:{sessionId:{in:sessionIds}},select:{id:true}}),
      tx.interviewAnswer.findMany({where:{sessionId:{in:sessionIds}},select:{id:true}}),
      tx.interviewTranscript.findMany({where:{answer:{sessionId:{in:sessionIds}}},select:{id:true}}),
      tx.interviewProgressEvent.findMany({where:{sessionId:{in:sessionIds}},select:{id:true}}),
      tx.interviewConsent.findMany({where:{sessionId:{in:sessionIds}},select:{id:true}}),
      tx.interviewSessionEvent.findMany({where:{sessionId:{in:sessionIds}},select:{id:true}}),
      tx.recordingSegment.findMany({where:{recording:{sessionId:{in:sessionIds}}},select:{id:true}}),
      tx.assessmentCriterion.findMany({where:{report:{sessionId:{in:sessionIds}}},select:{id:true}}),
      tx.assessmentObservation.findMany({where:{report:{sessionId:{in:sessionIds}}},select:{id:true}}),
      tx.assessmentCorrection.findMany({where:{report:{sessionId:{in:sessionIds}}},select:{id:true}}),
      tx.lLMRequestUsage.findMany({where:{report:{sessionId:{in:sessionIds}}},select:{id:true}}),
      ...(candidateId ? [tx.hrReview.findMany({where:{application:{candidateId}},select:{id:true}}),tx.hrRemark.findMany({where:{application:{candidateId}},select:{id:true}}),tx.recruitmentEvent.findMany({where:{application:{candidateId}},select:{id:true}})] : []),
    ]);
    const entityIds = [id, ...children.flat().map(row=>row.id), ...(candidateId ? [candidateId] : []), ...(user.candidate?.applications.map(a => a.id) ?? []), ...sessionIds, ...recordings.map(r => r.id), ...media.map(m => m.id), ...reports.map(r => r.id)];
    const previewToken = createHash('sha256').update(JSON.stringify({ id, actor: actor.id, uid: user.firebaseUid, roles, counts, entityIds: [...entityIds].sort(), objects: [...objects].sort((a,b)=>a.key.localeCompare(b.key)) })).digest('hex');
    return { user, roles, candidateOnly, counts, blockers, objects, entityIds, previewToken };
  }
  async preview(id: string, actor: AuthUser) {
    const p = await this.impact(id, actor);
    return { alreadyDeleted: false, user: { id, displayName: p.user.displayName, email: p.user.email, status: p.user.status, roles: p.roles, isFirebaseBacked: isRealFirebaseUid(p.user.firebaseUid), isAdminCredential: !!p.user.adminCredential, deletedAt: p.user.deletedAt },
      candidate: p.user.candidate ? { id: p.user.candidate.id, fullName: p.user.candidate.fullName } : null, counts: p.counts, strategy: 'permanent' as const, canDirectDelete: !p.blockers.length, canRequestDeletion: false, blockers: p.blockers, previewToken: p.previewToken, requiresPassword: !p.candidateOnly,
      backupNotice: 'Active application data and owned storage will be erased. Existing backups and files already downloaded by authorized reviewers are not erased by this operation; restoration must reapply deletion tombstones.' };
  }
  private async verifyStaffPassword(actor: AuthUser, password?: string) {
    const c = await this.db.adminCredential.findUnique({ where: { userId: actor.id } });
    if (!c || !password || (c.lockedUntil && c.lockedUntil > new Date())) throw forbidden('Fresh administrator password verification is required.');
    if (!await verify(c.passwordHash, password).catch(() => false)) {
      await this.db.adminCredential.update({ where: { id: c.id }, data: { failedLoginAttempts: { increment: 1 }, ...(c.failedLoginAttempts >= 4 ? { lockedUntil: new Date(Date.now() + 900000) } : {}) } });
      throw forbidden('Administrator verification failed.');
    }
  }
  async request(id: string, dto: DeletionConfirmation, actor: AuthUser) {
    if (dto.confirm !== true || dto.confirmation !== 'DELETE' || !dto.previewToken) throw conflict('VALIDATION_FAILED','Review the deletion preview and type DELETE to confirm.');
    const existing = await this.db.userDeletionJob.findUnique({ where: { targetUserId: id } });
    if (existing) return this.status(existing.id, actor);
    const pre = await this.impact(id, actor);
    if (pre.blockers.length) throw conflict('CONFLICT', pre.blockers[0]!);
    if (pre.previewToken !== dto.previewToken) throw conflict('CONFLICT','Deletion impact changed. Reload the preview and confirm again.');
    if (!pre.candidateOnly) await this.verifyStaffPassword(actor, dto.password);
    let firebaseCreatedAt: string | null = null;
    if (isRealFirebaseUid(pre.user.firebaseUid)) {
      const auth = this.firebase.getAuthClient(); if (!auth) throw conflict('CONFLICT','Firebase administration is unavailable; nothing was deleted.');
      try { const external = await auth.getUser(pre.user.firebaseUid);
        if (external.uid !== pre.user.firebaseUid || (pre.user.email && external.email?.toLowerCase() !== pre.user.email.toLowerCase())) throw conflict('CONFLICT','Firebase identity verification failed.');
        firebaseCreatedAt = external.metadata.creationTime;
      } catch (e) { if ((e as { code?: string }).code !== 'auth/user-not-found') throw e; }
    }
    const job = await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users WHERE id=${id}::uuid FOR UPDATE`;
      const duplicate = await tx.userDeletionJob.findUnique({ where: { targetUserId: id } }); if (duplicate) return duplicate;
      const p = await this.impact(id, actor, tx);
      if (p.blockers.length || p.previewToken !== dto.previewToken || p.user.firebaseUid !== pre.user.firebaseUid) throw conflict('CONFLICT','Account or deletion impact changed. Review again.');
      if (p.user.candidate) await tx.$queryRaw`SELECT id FROM interview_sessions WHERE candidate_id=${p.user.candidate.id}::uuid FOR UPDATE`;
      const row = await tx.userDeletionJob.create({ data: { targetUserId: id, actorUserId: actor.id, candidateId: p.user.candidate?.id, firebaseUid: isRealFirebaseUid(p.user.firebaseUid) ? p.user.firebaseUid : null, firebaseUidHash: isRealFirebaseUid(p.user.firebaseUid) ? firebaseDeletionHash(p.user.firebaseUid) : null, firebaseCreatedAt, objects: json(p.objects), entityIds: json(p.entityIds), counts: json(p.counts) } });
      const now = new Date();
      await tx.user.update({ where: { id }, data: { status: 'DISABLED', deletedAt: now } });
      await tx.adminSession.updateMany({ where: { credential: { userId: id }, revokedAt: null }, data: { revokedAt: now } });
      if (p.user.candidate) {
        const candidateId = p.user.candidate.id;
        await tx.candidate.update({ where: { id: candidateId }, data: { deletedAt: now } });
        await tx.interviewSession.updateMany({ where: { candidateId, status: { in: ['PENDING','IN_PROGRESS','INTERRUPTED'] } }, data: { status: 'CANCELLED', reminderDueAt: null } });
        await tx.interviewRecording.updateMany({ where: { candidateId }, data: { deletedAt: now, status: 'DELETION_PENDING' } });
        await tx.assessmentReport.updateMany({ where: { session: { candidateId }, status: { in: ['PENDING','PROCESSING'] } }, data: { status: 'FAILED', phase: 'CANCELLED_CANDIDATE_DELETED', failureReason: 'CANDIDATE_DELETED', nextAttemptAt: null, processingAt: null } });
      }
      await tx.auditLog.create({ data: { actorUserId: actor.id, action: 'user.deletion_confirmed', entityType: 'deletion_job', entityId: row.id, summary: { state: 'DELETION_PENDING' } } });
      return row;
    });
    if (this.config.get('NODE_ENV', { infer: true }) !== 'test') void this.runOnce().catch(() => undefined);
    return this.publicJob(job);
  }
  private publicJob(job: UserDeletionJob) { return { operationId: job.id, state: job.state, deleted: job.state === 'COMPLETED', strategy: 'permanent' as const, attempts: job.attempts, failureCode: job.failureCode, nextAttemptAt: job.nextAttemptAt, firebaseDeleted: job.firebaseDone, storageDeleted: job.storageDone, completedAt: job.completedAt }; }
  private checkOperator(job: UserDeletionJob, actor: AuthUser) {
    if (!actor.roles.includes('SUPER_ADMIN') && (job.actorUserId !== actor.id || !actor.permissions.has(P.CANDIDATES_DELETE))) throw forbidden('This deletion operation is outside your scope.');
  }
  async status(id: string, actor: AuthUser) { const j = await this.db.userDeletionJob.findUnique({ where: { id } }); if (!j) throw notFound('Deletion operation'); this.checkOperator(j, actor); return this.publicJob(j); }
  async list(actor: AuthUser) {
    if (!actor.roles.includes('SUPER_ADMIN') && !actor.permissions.has(P.CANDIDATES_DELETE)) throw forbidden('Deletion management permission is required.');
    return (await this.db.userDeletionJob.findMany({ where: actor.roles.includes('SUPER_ADMIN') ? {} : { actorUserId: actor.id }, orderBy: { createdAt: 'desc' }, take: 100 })).map(j => this.publicJob(j));
  }
  async retry(id: string, actor: AuthUser) {
    await this.status(id, actor);
    await this.db.$transaction(async tx => {
      const changed = await tx.userDeletionJob.updateMany({ where: { id, state: 'PARTIALLY_FAILED' }, data: { state: 'RETRY_REQUIRED', attempts: 0, nextAttemptAt: null, failureCode: null, processingAt: null, leaseToken: null } });
      if(changed.count) await tx.auditLog.create({data:{actorUserId:actor.id,action:'user.deletion_retry_requested',entityType:'deletion_job',entityId:id,summary:{state:'RETRY_REQUIRED'}}});
    });
    return this.status(id, actor);
  }
  async runOnce() {
    if (this.running) return; this.running = true;
    try {
      // A crash on the final allowed attempt must become visible and manually retryable.
      await this.db.userDeletionJob.updateMany({where:{state:{notIn:['COMPLETED','PARTIALLY_FAILED']},attempts:{gte:5},OR:[{processingAt:null},{processingAt:{lt:new Date(Date.now()-600000)}}]},data:{state:'PARTIALLY_FAILED',failureCode:'ATTEMPT_BUDGET_EXHAUSTED',processingAt:null,leaseToken:null}});
      const job = await this.db.$transaction(async tx => {
        const rows = await tx.$queryRaw<{id:string}[]>`SELECT id FROM user_deletion_jobs WHERE state NOT IN ('COMPLETED','PARTIALLY_FAILED') AND attempts < 5 AND (next_attempt_at IS NULL OR next_attempt_at <= NOW()) AND (processing_at IS NULL OR processing_at < NOW() - interval '10 minutes') ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1`;
        if (!rows[0]) return null;
        return tx.userDeletionJob.update({ where: { id: rows[0].id }, data: { state: 'EXTERNAL_CLEANUP', attempts: { increment: 1 }, leaseToken: randomUUID(), processingAt: new Date() } });
      });
      if (job) await this.process(job);
    } finally { this.running = false; }
  }
  private async process(job: UserDeletionJob) {
    const owned = { id: job.id, leaseToken: job.leaseToken };
    const save = async (data: Prisma.UserDeletionJobUpdateManyMutationInput) => { if (!(await this.db.userDeletionJob.updateMany({ where: owned, data: { ...data, processingAt: new Date() } })).count) fail('LEASE_LOST'); };
    try {
      const target = await this.db.user.findUnique({ where: { id: job.targetUserId } });
      if (target && (!target.deletedAt || target.status !== 'DISABLED' || (job.firebaseUid && target.firebaseUid !== job.firebaseUid))) fail('TARGET_IDENTITY_CHANGED');
      if (job.firebaseUid && !job.firebaseDone) {
        const auth = this.firebase.getAuthClient(); if (!auth) fail('FIREBASE_UNAVAILABLE');
        try {
          const current = await auth!.getUser(job.firebaseUid);
          if (!job.firebaseCreatedAt || current.uid !== job.firebaseUid || current.metadata.creationTime !== job.firebaseCreatedAt) fail('FIREBASE_IDENTITY_CHANGED');
          await auth!.revokeRefreshTokens(job.firebaseUid); await auth!.deleteUser(job.firebaseUid);
          try { await auth!.getUser(job.firebaseUid); fail('FIREBASE_DELETE_NOT_VERIFIED'); } catch(e) { if ((e as {code?:string}).code !== 'auth/user-not-found') throw e; }
        } catch(e) { if ((e as {code?:string}).code !== 'auth/user-not-found') throw e; }
      }
      await save({ firebaseDone: true });
      // Wait out reserved provider requests before removing their accounting rows.
      const active = job.candidateId ? await this.db.lLMRequestUsage.count({ where: { report: { session: { candidateId: job.candidateId } }, status: 'RESERVED', createdAt: { gt: new Date(Date.now()-180000) } } }) : 0;
      if (active) fail('BACKGROUND_WORK_DRAINING');
      const objects = job.objects as unknown as ObjectRef[];
      for (const object of objects) {
        if (object.unsupported) fail('STORAGE_CONFIGURATION_REQUIRED');
        if (object.removed) continue;
        if (object.uploadId) await this.storage.abort(object.key, object.uploadId);
        await this.storage.remove(object.key);
        object.removed = true; await save({ objects: json(objects) });
      }
      await save({ storageDone: true, state: 'DATABASE_CLEANUP' });
      await this.db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM users WHERE id=${job.targetUserId}::uuid FOR UPDATE`;
        const lease = await tx.userDeletionJob.findFirst({ where: owned }); if (!lease) fail('LEASE_LOST');
        const ids = job.entityIds as string[];
        if (job.candidateId) {
          const cid = job.candidateId;
          const recordings = await tx.interviewRecording.findMany({ where: { candidateId: cid }, select: { objectKey: true } });
          const media = await tx.mediaAsset.findMany({where:{OR:[{candidateId:cid},{session:{candidateId:cid}}]},select:{objectKey:true}});
          recordings.push(...media);
          if (recordings.some(r => !objects.some(o => o.key===r.objectKey && o.removed))) fail('STORAGE_INVENTORY_CHANGED');
          await tx.lLMRequestUsage.deleteMany({ where: { report: { session: { candidateId: cid } } } });
          await tx.assessmentCorrection.deleteMany({ where: { report: { session: { candidateId: cid } } } });
          await tx.interviewRecording.deleteMany({ where: { candidateId: cid } });
          await tx.mediaAsset.deleteMany({ where: { OR: [{ candidateId: cid }, { session: { candidateId: cid } }] } });
          await tx.candidate.deleteMany({ where: { id: cid, deletedAt: { not: null } } });
        }
        await tx.notification.deleteMany({ where: { OR: [{ recipientId: job.targetUserId }, { entityId: { in: ids } }] } });
        await tx.auditLog.deleteMany({ where: { entityId: { in: ids } } });
        await tx.auditLog.updateMany({where:{actorUserId:job.targetUserId},data:{actorUserId:null,summary:Prisma.DbNull,requestId:null}});
        await tx.systemSetting.updateMany({where:{updatedById:job.targetUserId},data:{updatedById:null}});
        await tx.systemSetting.deleteMany({where:{key:`deletion-hold:${job.targetUserId}`}});
        await tx.referenceRubricVersion.updateMany({where:{approvedById:job.targetUserId},data:{approvedById:null}});
        await tx.interviewVoiceConfig.updateMany({where:{updatedByUserId:job.targetUserId},data:{updatedByUserId:null}});
        // Preserve other candidates' corrections without retaining the deleted staff identity.
        await tx.assessmentCorrection.updateMany({where:{actorUserId:job.targetUserId},data:{actorUserId:job.id}});
        await tx.integrationReference.deleteMany({ where: { entityId: { in: ids } } });
        await tx.adminCredential.deleteMany({ where: { userId: job.targetUserId } });
        await tx.user.deleteMany({ where: { id: job.targetUserId, deletedAt: { not: null }, status: 'DISABLED' } });
        if (await tx.user.count({ where: { id: job.targetUserId } }) || (job.candidateId && await tx.candidate.count({ where: { id: job.candidateId } }))) fail('DATABASE_DELETE_NOT_VERIFIED');
        await tx.userDeletionJob.update({ where: { id: job.id }, data: { state: 'COMPLETED', completedAt: new Date(), firebaseDone: true, storageDone: true, failureCode: null, firebaseUid: null, firebaseCreatedAt: null, objects: [], entityIds: [], processingAt: null, leaseToken: null, nextAttemptAt: null } });
        await tx.auditLog.create({ data: { actorUserId: (await tx.user.findUnique({ where: { id: job.actorUserId }, select: { id: true } }))?.id, action: 'user.deletion_completed', entityType: 'deletion_job', entityId: job.id, summary: { firebase: true, storage: true, database: true } } });
      }, { timeout: 30000 });
    } catch(error) {
      const code = error instanceof Error && /^(TARGET_IDENTITY_CHANGED|FIREBASE_IDENTITY_CHANGED|FIREBASE_UNAVAILABLE|FIREBASE_DELETE_NOT_VERIFIED|BACKGROUND_WORK_DRAINING|STORAGE_CONFIGURATION_REQUIRED|STORAGE_INVENTORY_CHANGED|DATABASE_DELETE_NOT_VERIFIED|LEASE_LOST)$/.test(error.message) ? error.message : 'EXTERNAL_OR_DATABASE_CLEANUP_FAILED';
      await this.db.userDeletionJob.updateMany({ where: owned, data: { state: job.attempts>=5 ? 'PARTIALLY_FAILED' : 'RETRY_REQUIRED', failureCode: code, nextAttemptAt: new Date(Date.now()+Math.min(300000,10000*2**job.attempts)), processingAt: null, leaseToken: null } });
    }
  }
}
