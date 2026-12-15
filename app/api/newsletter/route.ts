import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const SUBSCRIBERS_FILE = path.join(process.cwd(), 'lib', 'data', 'fallback', 'subscribers.json');

interface Subscriber {
  id: string;
  email: string;
  storeId: string;
  source: string;
  createdAt: string;
}

function loadSubscribers(): Subscriber[] {
  try {
    if (fs.existsSync(SUBSCRIBERS_FILE)) {
      const data = fs.readFileSync(SUBSCRIBERS_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch {}
  return [];
}

function saveSubscribers(subscribers: Subscriber[]): void {
  try {
    const dir = path.dirname(SUBSCRIBERS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(SUBSCRIBERS_FILE, JSON.stringify(subscribers, null, 2), 'utf8');
  } catch (e) {
    console.error('Failed to save subscribers to file:', e);
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeId = searchParams.get('storeId') || undefined;

    let list = loadSubscribers();
    if (storeId) {
      list = list.filter((s) => s.storeId === storeId);
    }

    return NextResponse.json({
      success: true,
      count: list.length,
      data: list,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, storeId = 'artisancrafts', source = 'storefront_footer' } = body;

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json(
        { success: false, error: 'A valid email address is required.' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const subscribers = loadSubscribers();

    const existing = subscribers.find(
      (s) => s.email === normalizedEmail && s.storeId === storeId
    );

    if (existing) {
      return NextResponse.json(
        {
          success: true,
          message: 'You are already registered for store announcements!',
          data: existing,
        },
        { status: 200 }
      );
    }

    const newSubscriber: Subscriber = {
      id: 'sub_' + Date.now(),
      email: normalizedEmail,
      storeId,
      source,
      createdAt: new Date().toISOString(),
    };

    subscribers.unshift(newSubscriber);
    saveSubscribers(subscribers);

    // Silent buyer->CRM mapping: also capture as a storefront lead (respects the
    // seller's autoCaptureFromStorefront toggle; duplicates merge). Never alters this response.
    try {
      const { ingestLeadWebhookEvent } = await import('@/lib/data/lead-generation-service');
      void ingestLeadWebhookEvent(storeId, {
        type: 'lead_capture',
        name: 'Newsletter Subscriber',
        email: normalizedEmail,
        source: 'STOREFRONT_FORM',
        productInterest: 'Newsletter Subscription',
        message: 'Subscribed via storefront newsletter',
      }).catch(() => {});
    } catch {}

    return NextResponse.json(
      {
        success: true,
        message: 'Thank you for subscribing to sovereign artisan announcements!',
        data: newSubscriber,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Subscription failed.' },
      { status: 500 }
    );
  }
}

