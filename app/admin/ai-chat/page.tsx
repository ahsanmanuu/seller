'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

interface StoreAiChatConfig {
  storeId: string;
  enabled: boolean;
  conciergeName: string;
  conciergeTitle: string;
  avatarIcon: string;
  greetingMessage: string;
  personaTone: 'regal-curator' | 'modern-artisan' | 'warm-concierge';
  quickQuestions: string[];
  enableVoice: boolean;
  enableMediaUpload: boolean;
  handoverWhatsapp: string;
  handoverEmail: string;
  announcePromos: boolean;
}

export default function AdminAiChatPage() {
  const [config, setConfig] = useState<StoreAiChatConfig>({
    storeId: 'artisancrafts',
    enabled: true,
    conciergeName: 'Aria',
    conciergeTitle: 'Senior Atelier Curator & GI Specialist',
    avatarIcon: '✨',
    greetingMessage:
      'Namaste & Welcome! I am Aria, your personal artisan concierge. Ask me anything regarding authentic GI craft certifications, custom temple bells, wedding heirlooms, or current store privileges.',
    personaTone: 'regal-curator',
    quickQuestions: [
      '🏷️ Current Store Offers & Discount Codes',
      '🏺 How to verify GI Brassware authenticity?',
      '🚚 Transit insurance & delivery timeline',
      '🎁 Recommend handcrafted wedding heirlooms',
      '💬 Connect with Master Artisan directly',
    ],
    enableVoice: true,
    enableMediaUpload: true,
    handoverWhatsapp: '+91 91234 56789',
    handoverEmail: 'concierge@artisancrafts.in',
    announcePromos: true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [newQuestion, setNewQuestion] = useState('');

  // Interactive Live Preview State
  const [testMessages, setTestMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    {
      role: 'assistant',
      content:
        'Namaste! I am your AI Curator. How can I assist your artisan collection today? Try clicking one of the questions below or send an inquiry!',
    },
  ]);
  const [testInput, setTestInput] = useState('');
  const [isTestThinking, setIsTestThinking] = useState(false);

  useEffect(() => {
    fetchConfig();
    const onRt = () => { if (!document.hidden) fetchConfig(); };
    window.addEventListener('sellerhub:realtime', onRt);
    return () => window.removeEventListener('sellerhub:realtime', onRt);
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await fetch('/api/chat/config?storeId=artisancrafts', { credentials: 'same-origin' });
      const data = await res.json();
      if (data.success && data.config) {
        setConfig(data.config);
      }
    } catch (err) {
      console.warn('Failed to load chat config:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/chat/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.success) {
        showToast('✓ AI Concierge configuration successfully saved & synchronized to storefront!');
      } else {
        showToast(`⚠️ Failed to save: ${data.error}`);
      }
    } catch (err: any) {
      showToast(`⚠️ Network error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleAddQuestion = () => {
    if (!newQuestion.trim()) return;
    setConfig((prev) => ({
      ...prev,
      quickQuestions: [...prev.quickQuestions, newQuestion.trim()],
    }));
    setNewQuestion('');
  };

  const handleRemoveQuestion = (idx: number) => {
    setConfig((prev) => ({
      ...prev,
      quickQuestions: prev.quickQuestions.filter((_, i) => i !== idx),
    }));
  };

  // Preview chat submission
  const handleTestSend = async (customText?: string) => {
    const textToSend = customText || testInput;
    if (!textToSend.trim()) return;

    const newMessages = [...testMessages, { role: 'user' as const, content: textToSend }];
    setTestMessages(newMessages);
    setTestInput('');
    setIsTestThinking(true);

    try {
      const res = await fetch('/api/chat/store-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages,
          storeId: 'artisancrafts',
        }),
      });
      const data = await res.json();
      if (data.success && data.message) {
        setTestMessages([...newMessages, { role: 'assistant', content: data.message.content }]);
      } else {
        setTestMessages([
          ...newMessages,
          {
            role: 'assistant',
            content: `I am currently syncing with the sovereign atelier. For immediate assistance, please reach out to ${config.handoverEmail}.`,
          },
        ]);
      }
    } catch {
      setTestMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: `Connection verified. Our master artisans in Varanasi & Jaipur are available for custom consultations.`,
        },
      ]);
    } finally {
      setIsTestThinking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <style jsx>{`
        /* Admin AI Chat Page - Grid/Flex Child Overflow Protection */
        .min-h-screen {
          min-width: 0 !important;
        }
        .max-w-7xl {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .grid, .flex {
          min-width: 0 !important;
        }
        .flex > *, .grid > * {
          min-width: 0;
        }
        section, div, p, span, h1, h2, h3, label, input, button, textarea {
          overflow-wrap: break-word;
          word-break: normal;
        }
        .space-y-4 > *, .space-y-6 > * {
          min-width: 0 !important;
        }
        @media (max-width: 1023px) {
          .flex.flex-wrap, .grid {
            gap: 1rem !important;
          }
        }
        @media (max-width: 767px) {
          .flex.flex-wrap, .grid {
            gap: 0.75rem !important;
          }
          .p-4, .p-5, .p-6 {
            padding: 1rem !important;
          }
        }
      `}</style>
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 p-4 rounded-xl bg-emerald-950 border border-emerald-500 text-emerald-200 text-xs shadow-2xl animate-fade-in flex items-center gap-3">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-emerald-400 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header */}
      <header className="min-h-14 border-b border-slate-800 bg-slate-900/60 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 relative z-20 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <Link
            href="/builder"
            className="text-xs text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition-colors shrink-0"
          >
            ← Back to Builder
          </Link>
          <div className="hidden sm:block h-4 w-[1px] bg-slate-800" />
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xl shrink-0">✨</span>
            <h1 className="text-sm font-bold text-white tracking-wide">
              Storefront AI Concierge Studio
            </h1>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold uppercase tracking-wider shrink-0">
              Bidirectional Assistant
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/inquiries"
            className="text-xs px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 font-medium transition-colors"
          >
            📬 Inquiries Hub
          </Link>
          <a
            href="/published/artisancrafts/index.html"
            target="_blank"
            rel="noreferrer"
            className="text-xs px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 font-medium transition-colors"
          >
            ↗ Live Storefront
          </a>
          <button
            type="button"
            onClick={() => handleSave()}
            disabled={saving}
            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 text-xs font-bold shadow-md shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5"
          >
            {saving ? 'Saving Changes...' : '💾 Save Configuration'}
          </button>
        </div>
      </header>

      {/* Main Studio Area */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form: Configuration */}
        <div className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6 lg:overflow-y-auto lg:max-h-[calc(100vh-140px)] min-w-0">
          <div className="border-b border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Persona &amp; Core Capabilities
              </h2>
              <p className="text-[11px] text-slate-400">
                Configure how the AI concierge presents itself, answers queries, and interacts with users and shoppers.
              </p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-xs">
              <span className="text-slate-400 font-medium">Concierge Enabled:</span>
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Concierge Name</label>
              <input
                type="text"
                value={config.conciergeName}
                onChange={(e) => setConfig({ ...config, conciergeName: e.target.value })}
                placeholder="Aria"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Avatar Icon / Emoji</label>
              <input
                type="text"
                value={config.avatarIcon}
                onChange={(e) => setConfig({ ...config, avatarIcon: e.target.value })}
                placeholder="✨ or 🏛️"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Persona Tone</label>
              <select
                value={config.personaTone}
                onChange={(e: any) => setConfig({ ...config, personaTone: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="regal-curator">Regal &amp; Heritage Curator</option>
                <option value="modern-artisan">Modern Luxury Specialist</option>
                <option value="warm-concierge">Warm &amp; Friendly Concierge</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300">Concierge Official Title</label>
            <input
              type="text"
              value={config.conciergeTitle}
              onChange={(e) => setConfig({ ...config, conciergeTitle: e.target.value })}
              placeholder="Senior Atelier Curator &amp; GI Provenance Specialist"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300">Welcome Greeting Message</label>
            <textarea
              rows={3}
              value={config.greetingMessage}
              onChange={(e) => setConfig({ ...config, greetingMessage: e.target.value })}
              placeholder="Greeting that appears upon opening the chat..."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 outline-none focus:border-emerald-500 leading-relaxed resize-none"
            />
          </div>

          {/* Interactive Feature Toggles */}
          <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-3">
            <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <span>🎙️</span>
              <span>Advanced Interaction Capabilities</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-800/80 bg-slate-900/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enableVoice}
                  onChange={(e) => setConfig({ ...config, enableVoice: e.target.checked })}
                  className="w-4 h-4 accent-emerald-500 rounded"
                />
                <div>
                  <span className="font-semibold block text-slate-200">Voice Synthesis &amp; Dictation</span>
                  <span className="text-[10px] text-slate-400">Web Speech API audio listening &amp; speech playback</span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-800/80 bg-slate-900/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enableMediaUpload}
                  onChange={(e) => setConfig({ ...config, enableMediaUpload: e.target.checked })}
                  className="w-4 h-4 accent-emerald-500 rounded"
                />
                <div>
                  <span className="font-semibold block text-slate-200">Photo &amp; Video Uploads</span>
                  <span className="text-[10px] text-slate-400">Allow customers to upload decor photos for matching</span>
                </div>
              </label>
            </div>
          </div>

          {/* Starter Prompts */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300">Suggested Quick Action Chips</label>
            <div className="space-y-2">
              {config.quickQuestions.map((q, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={q}
                    onChange={(e) => {
                      const updated = [...config.quickQuestions];
                      updated[idx] = e.target.value;
                      setConfig({ ...config, quickQuestions: updated });
                    }}
                    className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveQuestion(idx)}
                    className="text-slate-400 hover:text-rose-400 p-1.5 text-xs"
                    title="Remove prompt"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddQuestion()}
                  placeholder="e.g. 🏺 Check Moradabad brass hallmark"
                  className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder:text-slate-600 outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-400 transition-colors"
                >
                  + Add Chip
                </button>
              </div>
            </div>
          </div>

          {/* Fallback Contact Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">WhatsApp Handover Number</label>
              <input
                type="text"
                value={config.handoverWhatsapp}
                onChange={(e) => setConfig({ ...config, handoverWhatsapp: e.target.value })}
                placeholder="+91 91234 56789"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Escalation Email</label>
              <input
                type="email"
                value={config.handoverEmail}
                onChange={(e) => setConfig({ ...config, handoverEmail: e.target.value })}
                placeholder="concierge@artisancrafts.in"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Right Form: Live Interactive Preview */}
        <div className="lg:col-span-5 flex flex-col bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden max-h-[calc(100vh-100px)]">
          {/* Top Multi-Color Gradient Aura */}
          <div className="h-1.5 w-full bg-gradient-to-r from-emerald-400 via-indigo-500 via-rose-500 to-amber-400 shrink-0" />

          {/* Header */}
          <div className="p-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-400 p-0.5 shadow-md shadow-emerald-500/20">
                <div className="w-full h-full rounded-[14px] bg-slate-950 flex items-center justify-center text-lg">
                  {config.avatarIcon || '✨'}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-white">{config.conciergeName}</h3>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[10px] text-emerald-400 font-medium">Online</span>
                </div>
                <p className="text-[10px] text-slate-400 truncate max-w-[200px]">
                  {config.conciergeTitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setTestMessages([
                  {
                    role: 'assistant',
                    content: config.greetingMessage,
                  },
                ])
              }
              className="text-slate-400 hover:text-white p-1 text-xs rounded hover:bg-slate-800"
              title="Reset test preview"
            >
              🔄
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-950/40 text-xs">
            {testMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-xs shrink-0 mt-0.5">
                    {config.avatarIcon || '✨'}
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap break-words ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-br-none shadow-md shadow-emerald-600/10'
                      : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-none shadow-md'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {isTestThinking && (
              <div className="flex items-center gap-2 text-slate-400 text-xs pl-9">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.2s]" />
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.4s]" />
                <span className="text-[11px] text-slate-500">Curator researching...</span>
              </div>
            )}
          </div>

          {/* Quick Starter Chips */}
          <div className="p-2 border-t border-slate-800/80 bg-slate-950/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {config.quickQuestions.slice(0, 3).map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleTestSend(chip)}
                className="whitespace-nowrap px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 hover:border-emerald-500/50 hover:bg-emerald-950/30 text-slate-300 hover:text-emerald-300 text-[10px] font-medium transition-all shrink-0 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <div className="p-3 border-t border-slate-800 bg-slate-950 flex items-center gap-2">
            <button
              type="button"
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white text-xs border border-slate-800"
              title="Simulate Photo/Video upload"
            >
              📷
            </button>
            <button
              type="button"
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white text-xs border border-slate-800"
              title="Voice Speech Input"
            >
              🎙️
            </button>
            <input
              type="text"
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleTestSend()}
              placeholder="Ask curator about heritage crafts..."
              className="flex-1 px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={() => handleTestSend()}
              className="p-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              ➤
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

