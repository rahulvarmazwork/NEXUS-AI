import crypto from 'node:crypto';
import path from 'node:path';

// =============================================================================
// PASSWORD HASHING (OWASP memory-hard scrypt + per-user random salt)
// =============================================================================
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) return reject(err);
        resolve(`scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derivedKey.toString('hex')}`);
      }
    );
  });
}

export function verifyPassword(password: string, storedHash: string | null | undefined): Promise<boolean> {
  return new Promise((resolve) => {
    if (!storedHash || !password) return resolve(false);
    const parts = storedHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return resolve(false);
    const [, nStr, rStr, pStr, salt, expectedHex] = parts;
    const N = Number(nStr);
    const r = Number(rStr);
    const p = Number(pStr);
    if (!N || !r || !p || !salt || !expectedHex) return resolve(false);

    crypto.scrypt(password, salt, expectedHex.length / 2, { N, r, p }, (err, derivedKey) => {
      if (err) return resolve(false);
      const expectedBuf = Buffer.from(expectedHex, 'hex');
      if (derivedKey.length !== expectedBuf.length) return resolve(false);
      resolve(crypto.timingSafeEqual(derivedKey, expectedBuf));
    });
  });
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 10) {
    return 'Password must be at least 10 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include uppercase letters, lowercase letters, and at least one number.';
  }
  return null;
}

// =============================================================================
// TOKENS & IDs
// =============================================================================
export function generateId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomBytes(12).toString('hex')}`;
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256Hex(value: string | Buffer): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// =============================================================================
// RFC 6238 TOTP MFA (Zero external dependencies, Authenticator App compatible)
// =============================================================================
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateBase32Secret(byteLen = 20): string {
  const bytes = crypto.randomBytes(byteLen);
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(encoded: string): Buffer {
  const clean = encoded.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function hotp(secretBase32: string, counter: number): string {
  const key = base32Decode(secretBase32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secretBase32: string, code: string, windowSteps = 1): boolean {
  const clean = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean) || !secretBase32) return false;
  const step = Math.floor(Date.now() / 1000 / 30);
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    if (timingSafeStringEqual(hotp(secretBase32, step + delta), clean)) {
      return true;
    }
  }
  return false;
}

export function buildOtpAuthUri(email: string, secretBase32: string): string {
  const issuer = encodeURIComponent('NEXUS AI');
  const label = encodeURIComponent(`NEXUS AI:${email}`);
  return `otpauth://totp/${label}?secret=${secretBase32}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

export function generateBackupCodes(count = 8): { plain: string[]; hashes: string[] } {
  const plain: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    plain.push(formatted);
    hashes.push(sha256Hex(formatted));
  }
  return { plain, hashes };
}

// =============================================================================
// IN-MEMORY SLIDING-WINDOW RATE LIMITER
// =============================================================================
interface Bucket {
  hits: number[];
}

const globalRateStore = globalThis as typeof globalThis & {
  __nexusRateBuckets?: Map<string, Bucket>;
};
const rateBuckets: Map<string, Bucket> = (globalRateStore.__nexusRateBuckets ??= new Map<string, Bucket>());

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (rateBuckets.size > 10000) {
    for (const [k, b] of rateBuckets.entries()) {
      const kept = b.hits.filter((ts: number) => ts > cutoff);
      if (kept.length === 0) rateBuckets.delete(k);
      else b.hits = kept;
    }
  }

  const bucket = rateBuckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((ts: number) => ts > cutoff);

  if (bucket.hits.length >= maxRequests) {
    const oldest = bucket.hits[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.hits.push(now);
  rateBuckets.set(key, bucket);
  return { allowed: true, retryAfterSec: 0 };
}

export function parseDeviceLabel(userAgent: string): string {
  const ua = userAgent || '';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua) && !/Chrome\//.test(ua)
          ? 'Safari'
          : /curl\//i.test(ua)
            ? 'API Client'
            : 'Browser';
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iOS/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS X/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Unknown OS';
  return `${browser} on ${os}`;
}

// =============================================================================
// SAFE PATH CONFINEMENT & FILE VALIDATION / HEURISTIC MALWARE SCAN
// =============================================================================
export function safeResolveInside(baseDir: string, filename: string): string {
  const safeName = path.basename(filename);
  const resolvedBase = path.resolve(baseDir);
  const target = path.resolve(resolvedBase, safeName);
  if (!target.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid file path.');
  }
  return target;
}

const EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

export interface FileScanResult {
  allowed: boolean;
  scanStatus: 'clean' | 'flagged' | 'quarantined';
  scanDetail: string;
  detectedExt: string;
  detectedMime: string;
}

export function validateAndScanDocument(fileName: string, buffer: Buffer): FileScanResult {
  const MAX_BYTES = 5 * 1024 * 1024;
  if (buffer.length === 0) {
    return { allowed: false, scanStatus: 'quarantined', scanDetail: 'Empty file rejected.', detectedExt: '', detectedMime: '' };
  }
  if (buffer.length > MAX_BYTES) {
    return { allowed: false, scanStatus: 'quarantined', scanDetail: 'File exceeds 5 MB upload limit.', detectedExt: '', detectedMime: '' };
  }

  const ext = path.extname(fileName).toLowerCase();
  const allowedExts = new Set(['.pdf', '.txt', '.md', '.csv']);
  if (!allowedExts.has(ext)) {
    return {
      allowed: false,
      scanStatus: 'quarantined',
      scanDetail: 'Unsupported file type. Allowed: .pdf, .txt, .md, .csv.',
      detectedExt: ext,
      detectedMime: '',
    };
  }

  // Binary executable signature checks (PE/MZ, ELF, Mach-O)
  const isPE = buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a;
  const isELF = buffer.length >= 4 && buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46;
  const isMachO = buffer.length >= 4 && ((buffer[0] === 0xfe && buffer[1] === 0xed) || (buffer[0] === 0xcf && buffer[1] === 0xfa));
  if (isPE || isELF || isMachO) {
    return { allowed: false, scanStatus: 'quarantined', scanDetail: 'Executable binary content detected and blocked.', detectedExt: ext, detectedMime: '' };
  }

  const asLatin1 = buffer.toString('latin1');
  if (asLatin1.includes(EICAR_SIGNATURE)) {
    return { allowed: false, scanStatus: 'quarantined', scanDetail: 'EICAR test malware signature detected and blocked.', detectedExt: ext, detectedMime: '' };
  }

  if (ext === '.pdf') {
    const isPdfHeader = buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    if (!isPdfHeader) {
      return { allowed: false, scanStatus: 'quarantined', scanDetail: 'File extension is .pdf but header magic bytes are invalid.', detectedExt: ext, detectedMime: '' };
    }
    const hasRiskyPdfAction = /\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction)\b/.test(asLatin1);
    if (hasRiskyPdfAction) {
      return {
        allowed: true,
        scanStatus: 'flagged',
        scanDetail: 'Heuristic scan flagged embedded PDF scripts/actions. Review cautiously before opening (use ClamAV for full AV scanning).',
        detectedExt: '.pdf',
        detectedMime: 'application/pdf',
      };
    }
    return {
      allowed: true,
      scanStatus: 'clean',
      scanDetail: 'Passed magic-byte & heuristic signature scan (no embedded PDF JS/Launch actions detected).',
      detectedExt: '.pdf',
      detectedMime: 'application/pdf',
    };
  }

  // Plain-text formats (.txt, .md, .csv)
  const textSample = buffer.subarray(0, Math.min(buffer.length, 65536)).toString('utf8');
  if (textSample.includes('\u0000')) {
    return { allowed: false, scanStatus: 'quarantined', scanDetail: 'Binary NUL bytes found in text upload.', detectedExt: ext, detectedMime: '' };
  }
  const hasScript = /<script\b|javascript:/i.test(textSample);
  const mime = ext === '.csv' ? 'text/csv' : ext === '.md' ? 'text/markdown' : 'text/plain';
  return {
    allowed: true,
    scanStatus: hasScript ? 'flagged' : 'clean',
    scanDetail: hasScript
      ? 'Heuristic scan noticed script-like markup in text file; served as inert attachment download only.'
      : 'Passed text encoding & heuristic malware check.',
    detectedExt: ext,
    detectedMime: mime,
  };
}

export function validateAvatarImage(buffer: Buffer): { ok: boolean; ext: string; mime: string; error?: string } {
  const MAX_BYTES = 2 * 1024 * 1024;
  if (buffer.length === 0 || buffer.length > MAX_BYTES) {
    return { ok: false, ext: '', mime: '', error: 'Profile image must be between 1 byte and 2 MB.' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { ok: true, ext: '.png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ok: true, ext: '.jpg', mime: 'image/jpeg' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ok: true, ext: '.webp', mime: 'image/webp' };
  }
  return { ok: false, ext: '', mime: '', error: 'Only valid PNG, JPEG, or WebP images are accepted (SVG is blocked for security).' };
}
