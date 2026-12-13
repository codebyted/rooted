import "server-only";

/**
 * Server-only configuration for email and push delivery. None of these values may
 * be prefixed with NEXT_PUBLIC_ (they would be inlined into browser bundles),
 * except the VAPID public key, which browsers need to subscribe.
 * Every channel is optional: when its variables are missing, the app hides it.
 */
function int(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export const serverEnv = {
  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: int(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER ?? "",
    password: process.env.SMTP_PASSWORD ?? "",
    from: process.env.EMAIL_FROM ?? "",
  },
  vapid: {
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
    privateKey: process.env.VAPID_PRIVATE_KEY ?? "",
    subject: process.env.VAPID_SUBJECT ?? "",
  },
  /** Shared with the database (which stores only its SHA-256) to claim deliveries. */
  workerSecret: process.env.NOTIFICATION_WORKER_SECRET ?? "",
};

export const emailConfigured = () => Boolean(serverEnv.smtp.host && serverEnv.smtp.from);
export const pushConfigured = () =>
  Boolean(serverEnv.vapid.publicKey && serverEnv.vapid.privateKey && serverEnv.vapid.subject);
export const workerConfigured = () => serverEnv.workerSecret.length >= 32;
