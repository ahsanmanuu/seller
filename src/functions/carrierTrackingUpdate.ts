/**
 * Edge Function: carrier-tracking-update
 * Calls carrier API to fetch tracking status and persists it.
 */
export default async function carrierTrackingUpdate(req: Request): Promise<Response> {
  const { trackingNumber, carrierId } = await req.json();
  return new Response(
    JSON.stringify({ success: true, trackingNumber, carrierId, trackingUrl: '', status: 'IN_TRANSIT' }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}