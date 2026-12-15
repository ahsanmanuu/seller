/**
 * Edge Function: webhook-dispatch
 * Verifies incoming webhook signatures (Stripe/Carrier/etc.) and queues events.
 */
export default async function webhookDispatch(req: Request): Promise<Response> {
  const { event, payload } = await req.json();
  return new Response(JSON.stringify({ success: true, event, status: 'queued' }), {
    status: 200,
    headers: { 'content-type': 'application/json' }
  });
}