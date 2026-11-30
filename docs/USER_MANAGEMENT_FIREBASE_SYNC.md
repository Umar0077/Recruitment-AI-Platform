# InterviewOS — User Management & Firebase Authentication Synchronization

## Overview
All user accounts in BaliTech InterviewOS (`/admin/team`, `/admin/candidates`, and portal provisioning) now persist cleanly to **PostgreSQL** via NestJS APIs and synchronize deterministically with **Firebase Authentication** (`ai-recruitment-4d3e4`) without disturbing InterviewOS's separate local administrator credential architecture (`admin-local:...`).

## Identity Boundaries
- **Candidates (`CANDIDATE`)**: Backed by Firebase Authentication UIDs (`firebase_uid`) and verified identities (`auth_identities`).
- **Staff / Administrators (`SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER`, `REVIEWER`)**: Authenticated via separate Argon2id `admin_credentials` and `HttpOnly`, `SameSite=Strict`, CSRF/Origin-checked `admin_sessions` with `firebase_uid = admin-local:<uuid>`.
  - `isRealFirebaseUid()` ensures Firebase Admin SDK is **never** called for `admin-local:...`, `pending-invite:...`, `deleted:...`, `dev-...`, or `seed-...` records.

## Implemented Flows & Compensation Safety

### 1. User Creation (`POST /api/v1/users` & `POST /api/v1/candidates`)
- **Validation & Duplicate Prevention**: Checks case-insensitive active (`deletedAt: null`) email collisions in `users` and `candidates` before invoking external services (`409 CONFLICT`).
- **Firebase Provisioning + PostgreSQL Compensation (`FirebaseAdminService.provisionCandidateUser`)**:
  - When `createFirebaseUser` / `createPortalAccount` is enabled for candidates, Firebase Admin SDK creates or looks up the Firebase Auth account first (`auth/email-already-exists` handled safely if not linked in DB).
  - Inside a PostgreSQL `$transaction`, `User`, `UserRole`, `AuthIdentity`, `Candidate`, and optional initial `Application` (`RecruitmentEvent: APPLICATION_RECEIVED`) are created atomically.
  - **Compensation Rollback**: If the PostgreSQL transaction fails, `FirebaseAdminService.rollbackCreatedUser(uid)` removes the newly provisioned Firebase Auth account so no orphan identity remains.
- **Staff Creation (`POST /api/v1/users` with `RECRUITER` / `HR_MANAGER` / `REVIEWER`)**:
  - Enforces 14+ character complexity policy (`checkPassword`), hashes with Argon2id (`passwordHash`), sets `mustChangePassword: true`, creates local `admin-local:<uuid>` + `AdminCredential`, and writes an `AuditLog` entry (`user.staff_created`). Super Admin creation remains blocked from UI/API (`403`, server bootstrap only).

### 2. Status Synchronization (`PATCH /api/v1/users/:id/status` & `PATCH /api/v1/candidates/:id/account-status`)
- Toggling `ACTIVE` ↔ `DISABLED`:
  - Syncs `FirebaseAdminService.setDisabled(uid, disabled)` and calls `revokeRefreshTokens(uid)` for Firebase-backed candidate accounts.
  - Revokes active `admin_sessions` if disabling a local credentialed account.
  - Prevents self-deactivation and protects the last active `SUPER_ADMIN`.
  - Records `user.status_changed` in `audit_logs` with `{ firebaseSynced }`.

### 3. Safe Account Removal & Policy-Safe Deletion
- **Additive Schema Migration**: `20261125210500_user_deletion_tracking` adds nullable `deleted_at`, `deleted_by_id`, `deletion_reason` on `users` and `deleted_at` on `candidates` (`users_status_deleted_at_idx`).
- **Pre-Deletion Impact Preview (`GET /api/v1/users/:id/deletion-preview` & `GET /api/v1/candidates/:id/deletion-preview`)**:
  - Computes real counts of `applications`, `interviews`, `completedInterviews`, `answers`, `recordings`, `hrReviews`, `assessments`, and `authoredRemarks`.
  - Selects strategy automatically:
    - `hard_delete_disposable`: Zero historical activity (`completedInterviews === 0 && answers === 0 && recordings === 0 && hrReviews === 0 && assessments === 0 && authoredRemarks === 0`). Removes Firebase Auth account and deletes disposable DB rows cleanly.
    - `anonymize_retain_history`: Completed interviews, answers, recordings, reviews, assessments, or remarks exist. Removes the Firebase Auth identity (`deleteUser(uid)`), revokes/removes sessions, sets `firebaseUid = deleted:<id>`, clears PII (`email: null`, `displayName: "Deleted Account"`, `fullName: "Deleted Candidate"`, `phone: null`, `location: null`), sets `deletedAt` / `deletedById` / `deletionReason`, and **preserves** completed interviews, submitted answers, recordings, HR reviews, AI assessments, and audit logs.
- **Role Boundaries**:
  - Permanent deletion requires `users:manage` (`SUPER_ADMIN`) or explicit `candidates:delete`, plus `{ confirm: true }`.
  - Scoped `RECRUITER` accounts receive `canDirectDelete: false` and submit `POST /api/v1/users/:id/deletion-request`, creating an audit entry (`user.deletion_requested`) and notifying Super Admins.

## Key Files
- `backend/src/integrations/firebase/firebase-admin.service.ts`
- `backend/src/modules/auth/auth.module.ts`
- `backend/src/modules/users/users.module.ts`
- `backend/src/modules/candidates/candidates.module.ts`
- `database/prisma/migrations/20261125210500_user_deletion_tracking/migration.sql`
- `frontend/src/components/api/admin/management.tsx`
- `frontend/src/components/api/admin/user-deletion-dialog.tsx`
