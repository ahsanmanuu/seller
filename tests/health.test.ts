import { describe, it, expect } from 'vitest';
import { GET } from '../app/api/health/route';

describe('Health Check API Route', () => {
  it('should return status ok with 200 HTTP code', async () => {
    const response = await GET();
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.status).toBe('UP');
    expect(data.database?.status).toBe('healthy');
  });
});

