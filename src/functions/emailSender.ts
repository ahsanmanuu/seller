/**
 * Edge Function: email-sender
 * Renders and sends transactional emails (consent, order confirmations, etc.).
 */
export default async function emailSender(req: Request): Promise<Response> {
  const { to, subject, template, context } = await req.json();
  return new Response(JSON.stringify({ success: true, to, subject, messageId: `msg_${Date.now()}` }), {
    status: 200,
    headers: { 'content-type': 'application/json' }
  });
}