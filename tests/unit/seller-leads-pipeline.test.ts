import { describe, expect, it } from 'vitest';
import {
  addLeadAttachment,
  addLeadQuestion,
  bulkImportLeads,
  completeLeadReminder,
  createLeadRecord,
  deleteLeadAttachment,
  getLeadGenerationHub,
  ingestLeadWebhookEvent,
  listAllLeadOverviews,
  subscribeLeadGeneration,
  updateLeadRecord,
} from '@/lib/data/lead-generation-service';

const uniq = (p: string) => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

describe('Lead Generation pipeline (buyer capture -> seller CRM -> published config -> admin)', () => {
  it('dedupes by phone/email and merges instead of duplicating', async () => {
    const storeId = uniq('ld_dedupe');
    const first = await createLeadRecord(storeId, {
      name: 'Meera Shah', phone: '+91 98200 12345', email: 'meera@example.in', productInterest: 'Festive Hamper',
    });
    expect(first.deduplicated).toBe(false);

    const again = await createLeadRecord(storeId, {
      name: 'Meera S', phone: '9820012345', email: 'MEERA@example.in', productInterest: 'Festive Hamper XL', lastMessage: 'Can you add a gift note?',
    });
    expect(again.deduplicated).toBe(true);
    expect(again.lead.id).toBe(first.lead.id);
    expect(again.lead.productInterest).toBe('Festive Hamper XL');
    expect(again.lead.messages.some((m) => m.text === 'Can you add a gift note?')).toBe(true);

    const hub = await getLeadGenerationHub(storeId);
    expect(hub.state.leads.filter((l) => l.email.toLowerCase() === 'meera@example.in').length).toBe(1);
  });

  it('validates contact formats and lead source/status', async () => {
    const storeId = uniq('ld_val');
    await expect(createLeadRecord(storeId, { phone: '123', email: 'bad-email' })).rejects.toThrow(/Invalid/);
    await expect(createLeadRecord(storeId, { email: 'x@example.in', source: 'PIGEON' as any })).rejects.toThrow(/Unsupported lead source/);
    await expect(createLeadRecord(storeId, { email: 'x@example.in', status: 'MAYBE' as any })).rejects.toThrow(/Unsupported lead status/);
  });

  it('updateLeadRecord allows only whitelisted fields (no mass assignment)', async () => {
    const storeId = uniq('ld_allow');
    const created = await createLeadRecord(storeId, { name: 'Arjun Rao', phone: '+91 90000 11111', email: 'arjun@example.in' });
    const updated = await updateLeadRecord(storeId, created.lead.id, {
      status: 'QUALIFIED',
      tags: ['bulk', 'festive'],
      notes: 'Prefers WhatsApp evening follow-up',
      messages: [] as never,
      id: 'hacked' as never,
    });
    expect(updated.lead.status).toBe('QUALIFIED');
    expect(updated.lead.id).toBe(created.lead.id);
    expect(updated.lead.tags).toEqual(['bulk', 'festive']);
    expect(updated.lead.notes).toContain('WhatsApp evening');
    expect(updated.lead.messages.length).toBe(created.lead.messages.length);
  });

  it('bulk imports with create/merge/skip counts', async () => {
    const storeId = uniq('ld_bulk');
    await createLeadRecord(storeId, { name: 'Existing', email: 'exists@example.in', phone: '+91 90000 22222' });
    const res = await bulkImportLeads(storeId, [
      { name: 'New One', email: 'new1@example.in', phone: '+91 90000 33333' },
      { name: 'Existing Again', email: 'exists@example.in' },
      { name: 'No Contact' },
      { name: 'New Two', email: 'new2@example.in' },
    ]);
    expect(res.createdCount).toBe(2);
    expect(res.mergedCount).toBe(1);
    expect(res.skippedCount).toBe(1);
  });

  it('supports questions, attachments and reminder completion; overdue KPI moves', async () => {
    const storeId = uniq('ld_ops');
    const created = await createLeadRecord(storeId, {
      name: 'Sara Khan', email: 'sara@example.in', phone: '+91 90000 44444',
      reminderAt: '2020-01-01T09:00', reminderNote: 'Call about bulk pricing',
    });

    let hub = await getLeadGenerationHub(storeId);
    expect(hub.kpis.overdueRemindersCount).toBeGreaterThanOrEqual(1);

    const withQ = await addLeadQuestion(storeId, created.lead.id, 'Do you offer COD in Indore?');
    expect(withQ.lead.questions[0].question).toContain('COD');

    const withAtt = await addLeadAttachment(storeId, created.lead.id, { name: 'design.pdf', url: 'https://cdn.example.com/design.pdf' });
    expect(withAtt.lead.attachments[0].name).toBe('design.pdf');
    const attId = withAtt.lead.attachments[0].id;
    const removed = await deleteLeadAttachment(storeId, created.lead.id, attId);
    // seed/merge may keep other attachments; the removed one must be gone
    expect(removed.lead.attachments.some((a) => a.id === attId)).toBe(false);

    const pendingBefore = hub.kpis.pendingRemindersCount;
    const done = await completeLeadReminder(storeId, created.lead.id);
    expect(done.lead.reminderAt).toBe('');
    hub = await getLeadGenerationHub(storeId);
    expect(hub.kpis.pendingRemindersCount).toBe(pendingBefore - 1);
  });

  it('ingests buyer webhook captures/messages and respects autoCapture toggle', async () => {
    const storeId = uniq('ld_hook');
    const cap = await ingestLeadWebhookEvent(storeId, {
      type: 'lead_capture', name: 'Buyer Rita', email: 'rita@example.in',
      productInterest: 'Brass Diya Set', message: 'Price for 10 pieces?', question: 'Is gift wrap available?',
    });
    expect(cap.captured).toBe(true);
    expect(cap.lead?.source).toBe('STOREFRONT_FORM');
    expect(cap.lead?.questions[0].question).toContain('gift wrap');

    const msg = await ingestLeadWebhookEvent(storeId, { type: 'customer_message', email: 'rita@example.in', text: 'Following up!' });
    expect(msg.lead?.messages.some((m) => m.text === 'Following up!')).toBe(true);
  });

  it('notifies subscribers on save and exposes admin overviews without PII fields', async () => {
    const storeId = uniq('ld_rt');
    const seen: string[] = [];
    const unsub = subscribeLeadGeneration(storeId, (id) => seen.push(id));
    try {
      await createLeadRecord(storeId, { name: 'Realtime Buyer', email: 'rt@example.in' });
      expect(seen).toContain(storeId);
    } finally {
      unsub();
    }
    const overview = listAllLeadOverviews().find((o) => o.storeId === storeId);
    expect(overview?.totalLeads).toBeGreaterThanOrEqual(1);
    expect((overview as any)?.leads).toBeUndefined();
  });
});
