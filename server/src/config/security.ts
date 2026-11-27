export const DEFAULT_JWT_SECRET = 'campussync-hackathon-secret-key-2026';

export const INSECURE_JWT_SECRETS = new Set([
  DEFAULT_JWT_SECRET,
  'change-me-to-a-long-random-string',
  'secret',
  'jwt_secret',
]);

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    if (!secret || INSECURE_JWT_SECRETS.has(secret) || secret.length < 32 || secret.trim() === '') {
      const msg = 'FATAL: Refusing to start in production mode (NODE_ENV=production) with default, missing, or insecure JWT_SECRET. A cryptographically secure secret (>= 32 chars) must be provided.';
      console.error(msg);
      throw new Error(msg);
    }
    return secret;
  }
  return secret || DEFAULT_JWT_SECRET;
}

export function getCookieSecret(): string {
  const secret = process.env.COOKIE_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 32)) {
    const msg = 'FATAL: Refusing to start in production mode (NODE_ENV=production) with missing or short COOKIE_SECRET (>= 32 chars required).';
    console.error(msg);
    throw new Error(msg);
  }
  return secret || 'campussync-cookie-secret-key-32chars';
}

export function getPasswordSalt(): string {
  return process.env.PASSWORD_SALT || 'campussync-salt';
}

export function validateProductionSecrets(
  nodeEnv = process.env.NODE_ENV,
  jwtSecret = process.env.JWT_SECRET
): void {
  if (nodeEnv === 'production') {
    if (!jwtSecret || INSECURE_JWT_SECRETS.has(jwtSecret) || jwtSecret.length < 32 || jwtSecret.trim() === '') {
      const msg = 'FATAL: Refusing to start in production mode (NODE_ENV=production) with default, missing, or insecure JWT_SECRET. A cryptographically secure secret (>= 32 chars) must be provided.';
      console.error(msg);
      throw new Error(msg);
    }
  }
}
