export const SERVER_CONFIG = {
  port: Number(process.env.PORT) || 3000,
  isProd: process.env.NODE_ENV === 'production',
  authDbPath: process.env['AUTH_DB_PATH'] || './data/nexus_auth.db',
  uploadStorageDir: process.env['UPLOAD_STORAGE_DIR'] || './local_uploads',
  adminBootstrapPasscode: process.env['ADMIN_BOOTSTRAP_PASSCODE']?.trim() || '',
};

export const AUTH_CONSTANTS = {
  sessionCookieName: 'nexus_session',
  oauthStateCookieName: 'oauth_state_nonce',
  sessionTtlMs: 7 * 24 * 60 * 60 * 1000,
  verifyTokenTtlMs: 24 * 60 * 60 * 1000,
  resetTokenTtlMs: 30 * 60 * 1000,
  mfaChallengeTtlMs: 5 * 60 * 1000,
  lockoutDurationMs: 15 * 60 * 1000,
  maxFailedAttempts: 5,
};
