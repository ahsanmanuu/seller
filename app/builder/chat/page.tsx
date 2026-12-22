'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useChatStore } from '@/stores/chat-store';
import { useBuilderStore } from '@/stores/builder-store';
import { INTAKE_QUESTIONS, QuestionDefinition } from '@/lib/ai/questions';

export default function AIChatPage() {
  const router = useRouter();
  const {
    messages,
    answers,
    currentStep,
    totalSteps,
    currentQuestion,
    isCompleted,
    isGenerating,
    error,
    initializeChat,
    submitAnswer,
    skipStep,
    goToStep,
    resetChat,
    generateBlueprint,
    setError,
  } = useChatStore();

  const resetBlueprint = useBuilderStore((s) => s.resetBlueprint);

  // Local input state for the active question
  const [inputValue, setInputValue] = useState<any>('');
  const [selectedMulti, setSelectedMulti] = useState<any[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize chat on mount
  useEffect(() => {
    initializeChat();
  }, [initializeChat]);

  // Sync local input value when currentQuestion changes
  useEffect(() => {
    if (!currentQuestion) return;
    const existingVal = answers[currentQuestion.field];
    if (existingVal !== undefined) {
      if (currentQuestion.inputType === 'multi-select' && Array.isArray(existingVal)) {
        setSelectedMulti(existingVal);
      } else {
        setInputValue(existingVal);
      }
    } else if (currentQuestion.defaultValue !== undefined) {
      if (currentQuestion.inputType === 'multi-select' && Array.isArray(currentQuestion.defaultValue)) {
        setSelectedMulti(currentQuestion.defaultValue);
      } else {
        setInputValue(currentQuestion.defaultValue);
      }
    } else {
      setInputValue('');
      setSelectedMulti([]);
    }
  }, [currentQuestion, answers]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, currentStep, isCompleted]);

  // Handle Text/Input Submission
  const handleSubmitCurrent = async () => {
    if (!currentQuestion) return;
    const val = currentQuestion.inputType === 'multi-select' ? selectedMulti : inputValue;
    const success = await submitAnswer(val);
    if (success) {
      setInputValue('');
      setSelectedMulti([]);
    }
  };

  // Handle Blueprint Generation & Transition to Visual Editor
  const handleGenerateAndOpenEditor = async () => {
    const blueprint = await generateBlueprint();
    if (blueprint) {
      resetBlueprint(blueprint);
      router.push('/builder');
    }
  };

  const progressPercent = Math.round(((currentStep - 1) / totalSteps) * 100);

  return (
    <div className="flex flex-col h-screen bg-[#090D16] text-slate-100 font-sans overflow-hidden">
      {/* TOP HEADER */}
      <header className="min-h-16 border-b border-[#1E293B] bg-[#0F172A]/90 backdrop-blur-md px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 z-20 shrink-0">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Link
            href="/builder"
            className="flex shrink-0 items-center gap-2 text-sm text-slate-400 hover:text-emerald-400 transition-colors"
          >
            <span>←</span> <span className="hidden sm:inline">Back to Studio</span>
          </Link>
          <div className="hidden h-4 w-px bg-slate-800 sm:block" />
          <div className="flex min-w-0 items-center gap-2">
            <span className="w-2.5 h-2.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
            <h1 className="truncate text-sm font-semibold text-slate-100 sm:text-base">
              SellerHub AI Storefront Architect
            </h1>
          </div>
        </div>

        {/* Progress Display */}
        <div className="flex items-center gap-3 sm:gap-6">
          <div className="flex items-center gap-3">
            <span className="whitespace-nowrap text-xs text-slate-400">
              {isCompleted ? 'Intake Complete (100%)' : `Step ${currentStep} of ${totalSteps} (${progressPercent}%)`}
            </span>
            <div className="hidden h-2 w-20 overflow-hidden rounded-full border border-slate-700 bg-slate-800 sm:block sm:w-32">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-amber-500 transition-all duration-300"
                style={{ width: `${isCompleted ? 100 : progressPercent}%` }}
              />
            </div>
          </div>

          <button
            onClick={() => {
              if (confirm('Are you sure you want to restart the questionnaire?')) {
                resetChat();
              }
            }}
            className="text-xs text-slate-400 hover:text-rose-400 transition-colors px-2 py-1 rounded border border-slate-700/50 hover:border-rose-900"
          >
            Reset Chat
          </button>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex overflow-hidden">
        {/* CONVERSATION HISTORY PANEL */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {messages.map((msg) => {
              const isAssistant = msg.role === 'assistant';
              const isSystem = msg.role === 'system';

              if (isSystem) {
                return (
                  <div key={msg.id} className="flex justify-center my-2">
                    <span className="text-xs text-slate-400 bg-slate-800/60 border border-slate-700/50 px-3 py-1 rounded-full">
                      {msg.content}
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 max-w-3xl ${isAssistant ? 'mr-auto' : 'ml-auto flex-row-reverse'}`}
                >
                  {/* Avatar */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                      isAssistant
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-700 text-slate-900 shadow-md shadow-emerald-900/30'
                        : 'bg-gradient-to-br from-amber-500 to-orange-600 text-slate-900 shadow-md shadow-amber-900/30'
                    }`}
                  >
                    {isAssistant ? 'AI' : 'You'}
                  </div>

                  {/* Bubble */}
                  <div
                    className={`rounded-2xl p-4 text-sm leading-relaxed border shadow-lg ${
                      isAssistant
                        ? 'bg-[#0F172A] border-[#1E293B] text-slate-200'
                        : 'bg-emerald-950/60 border-emerald-700/50 text-emerald-100'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* ACTIVE QUESTION ENGINE / SUMMARY PANEL */}
          <div className="p-6 bg-[#0F172A] border-t border-[#1E293B] shrink-0">
            {error && (
              <div className="mb-4 p-3 rounded-lg bg-rose-950/70 border border-rose-700/50 text-rose-200 text-sm flex items-center justify-between">
                <span>⚠️ {error}</span>
                <button
                  onClick={() => setError(null)}
                  className="text-xs text-rose-400 hover:text-rose-100 ml-4 font-bold"
                >
                  ✕
                </button>
              </div>
            )}

            {!isCompleted && currentQuestion ? (
              <div className="max-w-4xl mx-auto space-y-4">
                {/* Question Header */}
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                        Step {currentStep} of {totalSteps}
                      </span>
                      {currentQuestion.required ? (
                        <span className="text-xs text-amber-400 font-medium">* Required</span>
                      ) : (
                        <span className="text-xs text-slate-400">Optional</span>
                      )}
                    </div>
                    <h2 className="text-lg font-semibold text-slate-100 mt-1">
                      {currentQuestion.question}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">{currentQuestion.helper}</p>
                  </div>

                  {/* Navigation controls */}
                  <div className="flex items-center gap-2">
                    {currentStep > 1 && (
                      <button
                        onClick={() => goToStep(currentStep - 1)}
                        className="text-xs text-slate-400 hover:text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 transition-colors"
                      >
                        ← Back
                      </button>
                    )}
                    {!currentQuestion.required && (
                      <button
                        onClick={skipStep}
                        className="text-xs text-amber-400 hover:text-amber-300 px-3 py-1.5 rounded-lg border border-amber-800/60 hover:border-amber-700 bg-amber-950/30 transition-colors"
                      >
                        Skip ⏭️
                      </button>
                    )}
                  </div>
                </div>

                {/* DYNAMIC INPUT CONTROLS */}
                {/* 1. Single Select Cards */}
                {currentQuestion.inputType === 'single-select' && currentQuestion.options && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-56 overflow-y-auto pr-1">
                    {currentQuestion.options.map((opt) => {
                      const isSelected = inputValue === opt.value;
                      return (
                        <button
                          key={String(opt.value)}
                          type="button"
                          onClick={() => {
                            setInputValue(opt.value);
                            submitAnswer(opt.value);
                          }}
                          className={`p-3 text-left rounded-xl border transition-all text-xs flex flex-col justify-between ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-950/40 text-emerald-100 ring-1 ring-emerald-500'
                              : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                          }`}
                        >
                          <div className="font-semibold text-slate-200">{opt.label}</div>
                          {opt.description && (
                            <div className="text-[11px] text-slate-400 mt-1">{opt.description}</div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 2. Color Palette Selector */}
                {currentQuestion.inputType === 'color' && currentQuestion.options && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-60 overflow-y-auto pr-1">
                    {currentQuestion.options.map((opt) => {
                      const isSelected = inputValue?.primary === opt.value.primary;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            setInputValue(opt.value);
                            submitAnswer(opt.value);
                          }}
                          className={`p-3 text-left rounded-xl border transition-all ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-950/40 ring-1 ring-emerald-500'
                              : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-slate-200">{opt.label}</span>
                            {isSelected && <span className="text-emerald-400 text-xs">✓ Active</span>}
                          </div>
                          <div className="flex items-center gap-2">
                            {opt.preview?.map((color: string, idx: number) => (
                              <div
                                key={idx}
                                className="w-8 h-6 rounded border border-slate-700 shadow-sm"
                                style={{ backgroundColor: color }}
                                title={color}
                              />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 3. Multi-Select Chips */}
                {currentQuestion.inputType === 'multi-select' && currentQuestion.options && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                      {currentQuestion.options.map((opt) => {
                        const isChecked = selectedMulti.includes(opt.value);
                        return (
                          <button
                            key={String(opt.value)}
                            type="button"
                            onClick={() => {
                              setSelectedMulti((prev) =>
                                isChecked ? prev.filter((v) => v !== opt.value) : [...prev, opt.value]
                              );
                            }}
                            className={`p-2.5 text-left rounded-lg border text-xs flex items-center justify-between transition-colors ${
                              isChecked
                                ? 'border-emerald-500 bg-emerald-950/50 text-emerald-100'
                                : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <span className="font-medium">{opt.label}</span>
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center text-[10px] ${
                                isChecked ? 'bg-emerald-500 text-slate-900 font-bold' : 'border border-slate-700'
                              }`}
                            >
                              {isChecked ? '✓' : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-xs text-slate-400">
                        {selectedMulti.length} selected
                      </span>
                      <button
                        type="button"
                        onClick={handleSubmitCurrent}
                        disabled={selectedMulti.length === 0 && currentQuestion.required}
                        className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-slate-950 font-semibold text-xs transition-colors flex items-center gap-1.5"
                      >
                        Confirm Selection →
                      </button>
                    </div>
                  </div>
                )}

                {/* 4. Text / Email / Phone Input */}
                {['text', 'email', 'phone'].includes(currentQuestion.inputType) && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSubmitCurrent();
                    }}
                    className="flex gap-3"
                  >
                    <input
                      type={currentQuestion.inputType === 'email' ? 'email' : 'text'}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder={currentQuestion.placeholder}
                      className="flex-1 bg-slate-900 border border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition-colors"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-semibold text-xs transition-colors flex items-center gap-1.5 shrink-0"
                    >
                      Next Step →
                    </button>
                  </form>
                )}

                {/* 5. Textarea for Special Instructions */}
                {currentQuestion.inputType === 'textarea' && (
                  <div className="space-y-3">
                    <textarea
                      rows={3}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder={currentQuestion.placeholder}
                      className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl p-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition-colors resize-none"
                    />
                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={handleSubmitCurrent}
                        className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-semibold text-xs transition-colors flex items-center gap-1.5"
                      >
                        Complete Intake →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : isCompleted ? (
              /* SUMMARY AND FINAL CONFIRMATION PANEL */
              <div className="max-w-4xl mx-auto space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-emerald-400 flex items-center gap-2">
                      <span>✨</span> Storefront Intake Complete - Review & Generate
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Verify your answers below. You can edit any parameter before synthesizing your sovereign storefront.
                    </p>
                  </div>
                  <button
                    onClick={handleGenerateAndOpenEditor}
                    disabled={isGenerating}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-950 transition-all flex items-center gap-2"
                  >
                    {isGenerating ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                        Generating Blueprint...
                      </>
                    ) : (
                      <>
                        <span>🚀</span> Generate SellerHub Blueprint
                      </>
                    )}
                  </button>
                </div>

                {/* Answers Breakdown Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
                  {INTAKE_QUESTIONS.map((q) => {
                    const ans = answers[q.field];
                    let displayAns = 'Not specified';

                    if (ans !== undefined && ans !== null && ans !== '') {
                      if (Array.isArray(ans)) {
                        displayAns = ans.join(', ');
                      } else if (typeof ans === 'object' && ans.primary) {
                        displayAns = `Primary: ${ans.primary}`;
                      } else {
                        displayAns = String(ans);
                      }
                    } else if (q.defaultValue) {
                      displayAns = Array.isArray(q.defaultValue) ? q.defaultValue.join(', ') : String(q.defaultValue);
                    }

                    return (
                      <div
                        key={q.id}
                        className="p-3 rounded-lg border border-slate-800 bg-slate-900/50 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                              Step {q.id}
                            </span>
                            <button
                              onClick={() => goToStep(q.id)}
                              className="text-[11px] text-emerald-400 hover:underline"
                            >
                              Edit ✎
                            </button>
                          </div>
                          <div className="text-xs font-semibold text-slate-200 mt-1 line-clamp-1">
                            {q.question}
                          </div>
                          <div className="text-xs text-amber-200/90 mt-1 line-clamp-2 bg-slate-950/40 p-1.5 rounded border border-slate-800/80 font-mono">
                            {displayAns}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

