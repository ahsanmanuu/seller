import { NextRequest, NextResponse } from 'next/server';
import { getAIProvider, ChatProcessInput } from '@/lib/ai/provider';
import { INTAKE_QUESTIONS } from '@/lib/ai/questions';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const provider = getAIProvider();

    const input: ChatProcessInput = {
      action: body.action || (body.currentStep ? 'answer' : 'init'),
      step: typeof body.step === 'number' ? body.step : (body.currentStep !== undefined ? body.currentStep + 1 : 1),
      value: body.value !== undefined ? body.value : body.input,
      targetStep: body.targetStep,
      answers: body.answers || {},
      messages: body.messages || [],
    };

    const result = await provider.processChat(input);

    return NextResponse.json(result, { status: 200 });
  } catch (error: any) {
    console.error('[API /api/ai/chat] Error:', error);
    return NextResponse.json(
      {
        action: 'invalid_input',
        error: error.message || 'Internal server error while processing chat intake.',
        totalSteps: INTAKE_QUESTIONS.length,
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  const provider = getAIProvider();
  const initResult = await provider.processChat({
    action: 'init',
    step: 1,
    answers: {},
  });

  return NextResponse.json({
    status: 'ok',
    provider: provider.name,
    totalQuestions: INTAKE_QUESTIONS.length,
    initialQuestion: initResult,
  });
}

