import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { redis } from '@/lib/redis';
import { generateTotpSecret, resolveAdminSession, verifyTotpToken } from '@/lib/auth/admin-auth';

const TOTP_SECRET_PREFIX = 'admin:totp:';
const BACKUP_CODES_PREFIX = 'admin:backup:';

function generateBackupCodes(count = 8): string[] {
  return Array.from({ length: count }, () =>
    crypto.randomBytes(4).toString('hex').toUpperCase()
  );
}

function getOtpAuthUrl(email: string, secret: string): string {
  const issuer = encodeURIComponent('SellerHub OS');
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

export async function GET(request: NextRequest) {
  const session = resolveAdminSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const email = session.email;
    const secret = await redis.get(`${TOTP_SECRET_PREFIX}${email}`);

    if (!secret) {
      return NextResponse.json({
        success: true,
        enabled: false,
        message: '2FA not configured',
      });
    }

    return NextResponse.json({
      success: true,
      enabled: true,
      message: '2FA is enabled',
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Failed to check 2FA status' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = resolveAdminSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();
    const email = session.email;

    if (action === 'setup') {
      // Generate new TOTP secret
      const secret = generateTotpSecret();
      const otpAuthUrl = getOtpAuthUrl(email, secret);
      const backupCodes = generateBackupCodes();

      // Store temporarily (not enabled until verified)
      await redis.set(`${TOTP_SECRET_PREFIX}${email}:pending`, secret, 'PX', 10 * 60 * 1000);
      await redis.set(`${BACKUP_CODES_PREFIX}${email}:pending`, JSON.stringify(backupCodes), 'PX', 10 * 60 * 1000);

      return NextResponse.json({
        success: true,
        secret,
        otpAuthUrl,
        backupCodes,
        message: 'Scan QR code with authenticator app, then verify with a code',
      });
    }

    if (action === 'verify') {
      const token = String(body.token || '').trim();
      if (!token || token.length !== 6) {
        return NextResponse.json(
          { success: false, error: 'Enter a valid 6-digit code' },
          { status: 400 }
        );
      }

      const pendingSecret = await redis.get(`${TOTP_SECRET_PREFIX}${email}:pending`);
      if (!pendingSecret) {
        return NextResponse.json(
          { success: false, error: 'No pending 2FA setup. Start setup first.' },
          { status: 400 }
        );
      }

      if (!verifyTotpToken(pendingSecret, token)) {
        return NextResponse.json(
          { success: false, error: 'Invalid code. Check your authenticator app.' },
          { status: 400 }
        );
      }

      // Verify successful - enable 2FA
      const backupCodes = await redis.get(`${BACKUP_CODES_PREFIX}${email}:pending`);
      await redis.set(`${TOTP_SECRET_PREFIX}${email}`, pendingSecret);
      if (backupCodes) await redis.set(`${BACKUP_CODES_PREFIX}${email}`, backupCodes);
      await redis.del(`${TOTP_SECRET_PREFIX}${email}:pending`);
      await redis.del(`${BACKUP_CODES_PREFIX}${email}:pending`);

      return NextResponse.json({
        success: true,
        message: '2FA enabled successfully',
        backupCodes: backupCodes ? JSON.parse(backupCodes) : [],
      });
    }

    if (action === 'disable') {
      const currentToken = String(body.currentToken || '').trim();
      const secret = await redis.get(`${TOTP_SECRET_PREFIX}${email}`);

      if (!secret) {
        return NextResponse.json(
          { success: false, error: '2FA not enabled' },
          { status: 400 }
        );
      }

      if (!currentToken || !verifyTotpToken(secret, currentToken)) {
        return NextResponse.json(
          { success: false, error: 'Invalid current 2FA code' },
          { status: 400 }
        );
      }

      await redis.del(`${TOTP_SECRET_PREFIX}${email}`);
      await redis.del(`${BACKUP_CODES_PREFIX}${email}`);

      return NextResponse.json({
        success: true,
        message: '2FA disabled',
      });
    }

    if (action === 'challenge') {
      // Called during login to verify 2FA
      const token = String(body.token || '').trim();
      const backupCode = String(body.backupCode || '').trim().toUpperCase();

      const secret = await redis.get(`${TOTP_SECRET_PREFIX}${email}`);
      if (!secret) {
        return NextResponse.json({ success: true, required: false });
      }

      let verified = false;
      if (token && verifyTotpToken(secret, token)) {
        verified = true;
      } else if (backupCode) {
        const codesRaw = await redis.get(`${BACKUP_CODES_PREFIX}${email}`);
        if (codesRaw) {
          const codes = JSON.parse(codesRaw);
          const index = codes.indexOf(backupCode);
          if (index !== -1) {
            // Remove used backup code
            codes.splice(index, 1);
            await redis.set(`${BACKUP_CODES_PREFIX}${email}`, JSON.stringify(codes));
            verified = true;
          }
        }
      }

      if (!verified) {
        return NextResponse.json(
          { success: false, error: 'Invalid 2FA code or backup code' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        verified: true,
        message: '2FA verified',
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('Admin 2FA error:', err);
    return NextResponse.json({ success: false, error: '2FA operation failed' }, { status: 500 });
  }
}