/**
 * Edge Function: ai-insights
 * Returns analytics insights for a store over a given range.
 */
export default async function aiInsights(req: Request): Promise<Response> {
  const { storeId, range = '30d' } = await req.json();
  const insights = {
    storeId,
    range,
    revenueGrowth: 0,
    topProducts: [],
    rtoRate: 0,
    avgOrderValue: 0,
    generatedAt: new Date().toISOString()
  };
  return new Response(JSON.stringify({ success: true, insights }), {
    status: 200,
    headers: { 'content-type': 'application/json' }
  });
}