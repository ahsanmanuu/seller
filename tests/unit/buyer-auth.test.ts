import { describe, it, expect } from 'vitest';
import { registerBuyer, loginBuyer, generateBuyerToken, verifyBuyerToken } from '@/lib/auth/buyer-auth';

describe('Customer & Buyer Authentication Engine', () => {
  const testEmail = `user_${Date.now()}@sovereigncrafts.in`;
  const testPassword = 'UserPassword123!';
  // Unique phone per run avoids colliding with persisted buyers from prior runs.
  const testPhone = `+91${Math.floor(1000000000 + Math.random() * 9000000000)}`;

  it('should register a new buyer with secure password hashing and return a valid session token', async () => {
    const result = await registerBuyer({
      email: testEmail,
      password: testPassword,
      name: 'Princess Gayatri Devi',
      phone: testPhone,
      storeId: 'dtech-cart',
    });

    expect(result.success).toBe(true);
    expect(result.user).toBeDefined();
    expect(result.user?.email).toBe(testEmail);
    expect(result.token).toBeDefined();

    // Verify token
    const verified = verifyBuyerToken(result.token!);
    expect(verified).not.toBeNull();
    expect(verified?.email).toBe(testEmail);
    expect(verified?.name).toBe('Princess Gayatri Devi');
  });

  it('should reject registration if email already exists', async () => {
    const duplicate = await registerBuyer({
      email: testEmail,
      password: 'AnotherPassword999!',
      name: 'Duplicate User',
      storeId: 'dtech-cart',
    });

    expect(duplicate.success).toBe(false);
    expect(duplicate.error).toContain('already exists');
  });

  it('should authenticate valid buyer and reject invalid password', async () => {
    const failedLogin = await loginBuyer({
      email: testEmail,
      password: 'WrongPassword',
    });
    expect(failedLogin.success).toBe(false);

    const successfulLogin = await loginBuyer({
      email: testEmail,
      password: testPassword,
    });
    expect(successfulLogin.success).toBe(true);
    expect(successfulLogin.token).toBeDefined();
    expect(successfulLogin.user?.name).toBe('Princess Gayatri Devi');
  });

  it('should reject tampered or corrupted session tokens', () => {
    const fakeToken = 'eyJhbGciOiJIUzI1NiJ9.tampered_payload.invalidsig';
    const verified = verifyBuyerToken(fakeToken);
    expect(verified).toBeNull();
  });
});

