import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { INTAKE_QUESTIONS, QuestionDefinition, getQuestionByIndex } from '../lib/ai/questions';
import { ChatActionResult, ChatMessage } from '../lib/ai/provider';
import { StoreBlueprint } from '../lib/schemas/blueprint';

export interface ChatState {
  // State
  messages: ChatMessage[];
  answers: Record<string, any>;
  currentStep: number; // 1 to 16
  totalSteps: number;
  currentQuestion: QuestionDefinition | null;
  isCompleted: boolean;
  isGenerating: boolean;
  generatedBlueprint: StoreBlueprint | null;
  error: string | null;

  // Actions
  initializeChat: () => void;
  submitAnswer: (value: any) => Promise<boolean>;
  skipStep: () => Promise<boolean>;
  goToStep: (stepNumber: number) => void;
  resetChat: () => void;
  generateBlueprint: () => Promise<StoreBlueprint | null>;
  setError: (err: string | null) => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      messages: [],
      answers: {},
      currentStep: 1,
      totalSteps: INTAKE_QUESTIONS.length,
      currentQuestion: INTAKE_QUESTIONS[0] || null,
      isCompleted: false,
      isGenerating: false,
      generatedBlueprint: null,
      error: null,

      initializeChat: () => {
        const state = get();
        // If already initialized with messages, do not overwrite
        if (state.messages.length > 0) return;

        const firstQ = INTAKE_QUESTIONS[0];
        const welcomeMessage: ChatMessage = {
          id: `msg_welcome_${Date.now()}`,
          role: 'assistant',
          content: `Namaste! 🙏 I am your SellerHub AI Storefront Architect. I will guide you through designing a world-class, high-converting digital storefront in 16 rapid questions.\n\nLet's begin with your brand identity: **${firstQ.question}**`,
          timestamp: new Date().toISOString(),
          actionPayload: { step: 1, question: firstQ },
        };

        set({
          messages: [welcomeMessage],
          currentStep: 1,
          currentQuestion: firstQ,
          isCompleted: false,
          error: null,
        });
      },

      submitAnswer: async (value: any) => {
        const state = get();
        const currentQ = state.currentQuestion || INTAKE_QUESTIONS[state.currentStep - 1];
        if (!currentQ) return false;

        // Frontend validation first
        const validation = currentQ.validate(value);
        if (!validation.valid) {
          set({ error: validation.error || 'Invalid answer provided.' });
          return false;
        }

        set({ error: null });

        // Format value for display in chat
        let displayContent = String(value);
        if (Array.isArray(value)) {
          displayContent = value.join(', ');
        } else if (typeof value === 'object' && value !== null) {
          displayContent = value.label || JSON.stringify(value);
        }

        const userMsg: ChatMessage = {
          id: `msg_user_${Date.now()}`,
          role: 'user',
          content: displayContent,
          timestamp: new Date().toISOString(),
        };

        // Call backend API /api/ai/chat
        try {
          const res = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'answer',
              step: state.currentStep,
              value,
              answers: state.answers,
            }),
          });

          if (!res.ok) {
            throw new Error(`API responded with HTTP ${res.status}`);
          }

          const data: ChatActionResult = await res.json();

          if (data.action === 'invalid_input') {
            set({ error: data.error || 'Invalid input.' });
            return false;
          }

          const updatedAnswers = { ...state.answers, [currentQ.field]: value };

          if (data.action === 'ready_to_generate') {
            const assistantMsg: ChatMessage = {
              id: `msg_asst_${Date.now()}`,
              role: 'assistant',
              content: data.message || '✨ Excellent! All 16 intake requirements have been collected. Review your storefront specification below and confirm generation.',
              timestamp: new Date().toISOString(),
              actionPayload: data,
            };

            set({
              messages: [...state.messages, userMsg, assistantMsg],
              answers: updatedAnswers,
              isCompleted: true,
              currentQuestion: null,
              error: null,
            });
            return true;
          }

          if (data.action === 'ask_next_question' && data.step) {
            const nextQ = INTAKE_QUESTIONS[data.step - 1];
            const assistantMsg: ChatMessage = {
              id: `msg_asst_${Date.now()}`,
              role: 'assistant',
              content: data.message || `**Step ${data.step} of ${data.totalSteps}**: ${nextQ.question}`,
              timestamp: new Date().toISOString(),
              actionPayload: data,
            };

            set({
              messages: [...state.messages, userMsg, assistantMsg],
              answers: updatedAnswers,
              currentStep: data.step,
              currentQuestion: nextQ,
              error: null,
            });
            return true;
          }

          return true;
        } catch (err: any) {
          console.error('[useChatStore.submitAnswer] Error:', err);
          // Fallback to client-side progression if fetch fails (e.g. offline testing)
          const updatedAnswers = { ...state.answers, [currentQ.field]: value };
          if (state.currentStep >= state.totalSteps) {
            set({
              messages: [
                ...state.messages,
                userMsg,
                {
                  id: `msg_asst_${Date.now()}`,
                  role: 'assistant',
                  content: '✨ All questions completed! Review your storefront specification and confirm generation.',
                  timestamp: new Date().toISOString(),
                },
              ],
              answers: updatedAnswers,
              isCompleted: true,
              currentQuestion: null,
              error: null,
            });
          } else {
            const nextStep = state.currentStep + 1;
            const nextQ = INTAKE_QUESTIONS[nextStep - 1];
            set({
              messages: [
                ...state.messages,
                userMsg,
                {
                  id: `msg_asst_${Date.now()}`,
                  role: 'assistant',
                  content: `**Step ${nextStep} of ${state.totalSteps}**: ${nextQ.question}`,
                  timestamp: new Date().toISOString(),
                },
              ],
              answers: updatedAnswers,
              currentStep: nextStep,
              currentQuestion: nextQ,
              error: null,
            });
          }
          return true;
        }
      },

      skipStep: async () => {
        const state = get();
        const currentQ = state.currentQuestion || INTAKE_QUESTIONS[state.currentStep - 1];
        if (!currentQ) return false;

        if (currentQ.required) {
          set({ error: `Question ${state.currentStep} is required and cannot be skipped.` });
          return false;
        }

        set({ error: null });

        const userMsg: ChatMessage = {
          id: `msg_user_${Date.now()}`,
          role: 'user',
          content: '⏭️ Skipped',
          timestamp: new Date().toISOString(),
        };

        if (state.currentStep >= state.totalSteps) {
          set({
            messages: [
              ...state.messages,
              userMsg,
              {
                id: `msg_asst_${Date.now()}`,
                role: 'assistant',
                content: 'All questions completed! Review your storefront specification and confirm generation.',
                timestamp: new Date().toISOString(),
              },
            ],
            isCompleted: true,
            currentQuestion: null,
          });
          return true;
        }

        const nextStep = state.currentStep + 1;
        const nextQ = INTAKE_QUESTIONS[nextStep - 1];

        set({
          messages: [
            ...state.messages,
            userMsg,
            {
              id: `msg_asst_${Date.now()}`,
              role: 'assistant',
              content: `Skipped. **Step ${nextStep} of ${state.totalSteps}**: ${nextQ.question}`,
              timestamp: new Date().toISOString(),
            },
          ],
          currentStep: nextStep,
          currentQuestion: nextQ,
        });

        return true;
      },

      goToStep: (stepNumber: number) => {
        const state = get();
        if (stepNumber < 1 || stepNumber > state.totalSteps) return;

        const targetQ = INTAKE_QUESTIONS[stepNumber - 1];
        const rewindMsg: ChatMessage = {
          id: `msg_system_${Date.now()}`,
          role: 'system',
          content: `🔄 Rewound to Step ${stepNumber} of ${state.totalSteps}: **${targetQ.question}**`,
          timestamp: new Date().toISOString(),
        };

        set({
          currentStep: stepNumber,
          currentQuestion: targetQ,
          isCompleted: false,
          error: null,
          messages: [...state.messages, rewindMsg],
        });
      },

      resetChat: () => {
        const firstQ = INTAKE_QUESTIONS[0];
        const welcomeMessage: ChatMessage = {
          id: `msg_welcome_${Date.now()}`,
          role: 'assistant',
          content: `Namaste! 🙏 I am your SellerHub AI Storefront Architect. I will guide you through designing a world-class, high-converting digital storefront in 16 rapid questions.\n\nLet's begin with your brand identity: **${firstQ.question}**`,
          timestamp: new Date().toISOString(),
          actionPayload: { step: 1, question: firstQ },
        };

        set({
          messages: [welcomeMessage],
          answers: {},
          currentStep: 1,
          currentQuestion: firstQ,
          isCompleted: false,
          isGenerating: false,
          generatedBlueprint: null,
          error: null,
        });
      },

      generateBlueprint: async () => {
        const state = get();
        set({ isGenerating: true, error: null });

        try {
          // Primary endpoint: Dedicated generation engine
          const res = await fetch('/api/ai/generate-blueprint', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              answers: state.answers,
            }),
          });

          if (res.ok) {
            const data = await res.json();
            if (data.success && data.blueprint) {
              set({
                isGenerating: false,
                generatedBlueprint: data.blueprint,
              });
              return data.blueprint;
            }
          }

          // Fallback endpoint: Chat orchestrator
          const chatRes = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'generate',
              step: state.totalSteps,
              answers: state.answers,
            }),
          });

          if (!chatRes.ok) {
            throw new Error(`Generation API failed with HTTP ${chatRes.status}`);
          }

          const chatData: ChatActionResult = await chatRes.json();
          if (chatData.action === 'generate_blueprint' && chatData.blueprint) {
            set({
              isGenerating: false,
              generatedBlueprint: chatData.blueprint,
            });
            return chatData.blueprint;
          }

          throw new Error('No blueprint returned by provider.');
        } catch (err: any) {
          console.error('[useChatStore.generateBlueprint] Error:', err);
          set({ isGenerating: false, error: err.message || 'Failed to generate blueprint.' });
          return null;
        }
      },

      setError: (err: string | null) => set({ error: err }),
    }),
    {
      name: 'sovereign-store-intake-chat',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        messages: state.messages,
        answers: state.answers,
        currentStep: state.currentStep,
        isCompleted: state.isCompleted,
        generatedBlueprint: state.generatedBlueprint,
      }),
    }
  )
);

