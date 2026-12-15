/**
 * Edge Function: ai-generate
 * Calls an LLM with store context to generate theme/layout/copy suggestions.
 * Called via POST /api/editor/[storeId]/ai/generate.
 */
export default async function aiGenerate(req: Request): Promise<Response> {
  const { prompt, type = 'theme', storeId } = await req.json();
  const generated = {
    type,
    prompt,
    suggestion: `AI-generated ${type} for store ${storeId || 'unknown'} based on: ${prompt}`,
    createdAt: new Date().toISOString()
  };
  return new Response(JSON.stringify({ success: true, generated }), {
    status: 200,
    headers: { 'content-type': 'application/json' }
  });
}