import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { App, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { AppError } from "../../common/errors";
import type { EnvironmentVariables } from "../../config/env.validation";
import { readFirebaseServiceAccount, validateFirebaseConfig } from "../../config/firebase.config";

export type FirebaseProvisionResult = {
  uid: string;
  createdInFirebase: boolean;
  emailVerified: boolean;
  provider: string;
};

export type FirebaseDeleteResult = {
  deleted: boolean;
  alreadyMissing?: boolean;
  reason?: string;
};

/** Synthetic non-Firebase UID prefixes managed locally in PostgreSQL (never call Firebase Admin for these). */
const LOCAL_UID_PREFIXES = ["admin-local:", "pending-invite:", "deleted:", "manual:", "test:"] as const;

export function isRealFirebaseUid(uid: string | null | undefined): uid is string {
  return !!uid && !LOCAL_UID_PREFIXES.some((prefix) => uid.startsWith(prefix));
}

/**
 * Shared Firebase Admin SDK identity lifecycle service.
 * Only operates on verified Firebase UIDs; local administrator sessions (`admin-local:`) remain isolated in PostgreSQL.
 */
@Injectable()
export class FirebaseAdminService {
  private readonly logger = new Logger(FirebaseAdminService.name);
  private app: App | null = null;
  readonly configured: boolean;
  readonly emulatorHost: string;

  constructor(private readonly config: ConfigService<EnvironmentVariables, true>) {
    const projectId = config.get("FIREBASE_PROJECT_ID", { infer: true });
    const clientEmail = config.get("FIREBASE_CLIENT_EMAIL", { infer: true });
    const privateKey = config.get("FIREBASE_PRIVATE_KEY", { infer: true })?.replace(/\\n/g, "\n");
    const file = config.get("GOOGLE_APPLICATION_CREDENTIALS", { infer: true });
    this.emulatorHost = config.get("FIREBASE_AUTH_EMULATOR_HOST", { infer: true })?.trim() ?? "";

    validateFirebaseConfig({
      NODE_ENV: config.get("NODE_ENV", { infer: true }),
      AUTH_MODE: "firebase",
      FIREBASE_PROJECT_ID: projectId,
      FIREBASE_CLIENT_EMAIL: clientEmail,
      FIREBASE_PRIVATE_KEY: privateKey,
      GOOGLE_APPLICATION_CREDENTIALS: file,
      FIREBASE_AUTH_EMULATOR_HOST: this.emulatorHost,
    });

    const emulator = !!this.emulatorHost;
    this.configured = !!projectId && (emulator || !!file || (!!clientEmail && !!privateKey));
    if (!this.configured) return;

    const appName = `interviewos:${projectId}:${emulator ? "emulator" : "real"}`;
    try {
      this.app =
        getApps().find((a) => a.name === appName) ??
        initializeApp(
          emulator
            ? { projectId }
            : {
                projectId,
                credential: cert(file ? readFirebaseServiceAccount(file, projectId!) : { projectId, clientEmail, privateKey }),
              },
          appName,
        );
    } catch {
      throw new Error("Firebase Admin initialization failed; credential details withheld.");
    }
  }

  getAuthClient(): Auth | null {
    return this.app ? getAuth(this.app) : null;
  }

  async provisionCandidateUser(input: { email: string; displayName: string; password?: string }): Promise<FirebaseProvisionResult | null> {
    const auth = this.getAuthClient();
    if (!auth) return null;

    const email = input.email.trim().toLowerCase();
    try {
      const existing = await auth.getUserByEmail(email);
      return {
        uid: existing.uid,
        createdInFirebase: false,
        emailVerified: existing.emailVerified,
        provider: existing.providerData?.[0]?.providerId ?? "password",
      };
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== "auth/user-not-found") {
        this.logger.warn(`Firebase getUserByEmail failed (${code ?? "unknown"})`);
        throw new AppError("INTERNAL_ERROR", "Could not verify candidate account with Firebase Authentication.", HttpStatus.BAD_GATEWAY);
      }
    }

    try {
      const created = await auth.createUser({
        email,
        displayName: input.displayName.trim(),
        emailVerified: false,
        ...(input.password ? { password: input.password } : {}),
        disabled: false,
      });
      return {
        uid: created.uid,
        createdInFirebase: true,
        emailVerified: created.emailVerified,
        provider: input.password ? "password" : "password",
      };
    } catch (e) {
      const code = (e as { code?: string }).code;
      this.logger.warn(`Firebase createUser failed (${code ?? "unknown"})`);
      throw new AppError(
        code === "auth/email-already-exists" ? "CONFLICT" : "INTERNAL_ERROR",
        code === "auth/email-already-exists"
          ? "A Firebase Authentication account with this email already exists."
          : "Could not create candidate account in Firebase Authentication.",
        code === "auth/email-already-exists" ? HttpStatus.CONFLICT : HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async setDisabled(uid: string | null | undefined, disabled: boolean): Promise<{ updated: boolean; reason?: string }> {
    if (!isRealFirebaseUid(uid)) return { updated: false, reason: "local_identity_only" };
    const auth = this.getAuthClient();
    if (!auth) return { updated: false, reason: "firebase_not_configured" };

    try {
      await auth.updateUser(uid, { disabled });
      if (disabled) {
        await auth.revokeRefreshTokens(uid).catch(() => undefined);
      }
      return { updated: true };
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "auth/user-not-found") {
        this.logger.warn("Firebase user was missing during status sync.");
        return { updated: false, reason: "firebase_user_not_found" };
      }
      this.logger.warn(`Firebase updateUser failed (${code ?? "unknown"})`);
      throw new AppError("INTERNAL_ERROR", "Could not synchronize account status with Firebase Authentication.", HttpStatus.BAD_GATEWAY);
    }
  }

  async deleteUser(uid: string | null | undefined): Promise<FirebaseDeleteResult> {
    if (!isRealFirebaseUid(uid)) return { deleted: false, reason: "local_identity_only" };
    const auth = this.getAuthClient();
    if (!auth) {
      throw new AppError(
        "AUTH_NOT_CONFIGURED",
        "Firebase Admin SDK must be configured before deleting Firebase-backed accounts.",
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    try {
      await auth.revokeRefreshTokens(uid).catch(() => undefined);
      await auth.deleteUser(uid);
      return { deleted: true, alreadyMissing: false };
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "auth/user-not-found") {
        return { deleted: true, alreadyMissing: true };
      }
      this.logger.warn(`Firebase deleteUser failed (${code ?? "unknown"})`);
      throw new AppError(
        "INTERNAL_ERROR",
        "Could not delete Firebase Authentication identity; PostgreSQL records were not removed yet. Retry deletion.",
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async rollbackCreatedUser(uid: string): Promise<void> {
    if (!isRealFirebaseUid(uid)) return;
    await this.getAuthClient()?.deleteUser(uid).catch(() => undefined);
  }
}
