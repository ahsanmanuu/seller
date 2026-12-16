import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { redis } from '@/lib/redis';

const RESET_TOKEN_PREFIX = 'admin:reset:';
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'superadmin@sellerhub.in';

function generateResetToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

async function sendResetEmail(email: string, token: string): Promise<boolean> {
  // In production, integrate with your email service (SendGrid, Resend, etc.)
  // For now, log to console and store in Redis for testing
  const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/admin/reset-passkey?token=${token}`;
  console.log(`[ADMIN PASSKEY RESET] Email: ${email}`);
  console.log(`[ADMIN PASSKEY RESET] Reset URL: ${resetUrl}`);
  console.log(`[ADMIN PASSKEY RESET] Token expires in 30 minutes`);

  // Store token in Redis with email mapping
  await redis.set(`${RESET_TOKEN_PREFIX}${token}`, email, 'PX', RESET_TOKEN_TTL_MS);
  return true;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const action = String(body.action || 'request').trim();

    if (!email) {
      return NextResponse.json(
        { success: false, error: 'Email is required' },
        { status: 400 }
      );
    }

    // Verify email matches allowed admin emails
    const allowedEmails = new Set([
      ADMIN_EMAIL.toLowerCase(),
      'superadmin@sellerhub.in',
      'admin@sellerhub.in',
    ]);

    if (!allowedEmails.has(email)) {
      // Don't reveal if email exists - return generic success
      return NextResponse.json({
        success: true,
        message: 'If the email exists, a reset link has been sent.',
      });
    }

    if (action === 'request') {
      // Generate and send reset token
      const token = generateResetToken();
      await sendResetEmail(email, token);

      return NextResponse.json({
        success: true,
        message: 'If the email exists, a reset link has been sent.',
        // In development, include token for testing
        ...(process.env.NODE_ENV !== 'production' && { devToken: token }),
      });
    }

    if (action === 'verify') {
      const token = String(body.token || '').trim();
      if (!token) {
        return NextResponse.json(
          { success: false, error: 'Reset token is required' },
          { status: 400 }
        );
      }

      const storedEmail = await redis.get(`${RESET_TOKEN_PREFIX}${token}`);
      if (!storedEmail || storedEmail.toLowerCase() !== email) {
        return NextResponse.json(
          { success: false, error: 'Invalid or expired reset token' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: 'Token verified. You can now reset your passkey.',
        valid: true,
      });
    }

    if (action === 'reset') {
      const token = String(body.token || '').trim();
      const newPasskey = String(body.newPasskey || '').trim();

      if (!token || !newPasskey) {
        return NextResponse.json(
          { success: false, error: 'Token and new passkey are required' },
          { status: 400 }
        );
      }

      if (newPasskey.length < 8) {
        return NextResponse.json(
          { success: false, error: 'New passkey must be at least 8 characters' },
          { status: 400 }
        );
      }

      const storedEmail = await redis.get(`${RESET_TOKEN_PREFIX}${token}`);
      if (!storedEmail || storedEmail.toLowerCase() !== email) {
        return NextResponse.json(
          { success: false, error: 'Invalid or expired reset token' },
          { status: 400 }
        );
      }

      // Import and use admin-auth to reset password after token verification
      const { resetAdminPasswordWithToken } = await import('@/lib/auth/admin-auth');
      const rotated = resetAdminPasswordWithToken(email, newPasskey);

      if (!rotated.success) {
        return NextResponse.json(
          { success: false, error: rotated.error || 'Failed to reset passkey' },
          { status: 400 }
        );
      }

      // Delete used token
      await redis.del(`${RESET_TOKEN_PREFIX}${token}`);

      return NextResponse.json({
        success: true,
        message: 'Passkey reset successfully. You can now sign in.',
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    console.error('Admin forgot-passkey error:', err);
    return NextResponse.json(
      { success: false, error: 'Passkey reset request failed' },
      { status: 500 }
    );
  }
}