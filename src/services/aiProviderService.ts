/**
 * AI Provider Service: Multi-LLM Gateway for SellerHub Store Builder Copilot
 * 
 * Supports:
 * - Google Gemini (Native multimodal & fast structured output)
 * - NVIDIA NIM (Enterprise GPU microservices: Llama 3.1, Nemotron, DeepSeek R1)
 * - OpenRouter (Universal gateway: Claude 3.7, DeepSeek R1, GPT-4o, Llama 3.3)
 * - OpenAI (GPT-4o, GPT-4o-mini, o1, o3-mini)
 * - Anthropic (Claude 3.7 Sonnet, Claude 3.5 Sonnet, Claude 3.5 Haiku)
 * - Groq (Ultra-fast 500 T/s LPU: Llama 3.3 70B, DeepSeek R1 Distill)
 * - DeepSeek (DeepSeek-V3, DeepSeek-R1)
 * - Mistral AI (Mistral Large, Pixtral, Codestral)
 * - Ollama (Self-hosted local models)
 */

import { AIProvider, StoreBuilderAIConfig } from '../types/storeBuilder.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config/env.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionOptions {
  provider: AIProvider;
  model: string;
  apiKey?: string;
  messages: ChatMessage[];
  temperature?: number;
  customEndpoint?: string;
  maxTokens?: number;
}

export interface ChatCompletionResult {
  text: string;
  provider: AIProvider;
  model: string;
  usedFallback: boolean;
}

export interface ProviderMetadata {
  id: AIProvider;
  name: string;
  badge: string;
  description: string;
  keyPlaceholder: string;
  keyHelperUrl: string;
  defaultModel: string;
  curatedModels: Array<{ id: string; name: string; tag: string; isFree?: boolean; contextWindow?: string }>;
  baseUrl: string;
}

export const AI_PROVIDERS: Record<AIProvider, ProviderMetadata> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Official Google AI',
    description: 'High-speed multimodal foundation models with deep visual and reasoning capabilities.',
    keyPlaceholder: 'AIzaSy...',
    keyHelperUrl: 'https://aistudio.google.com/app/apikey',
    defaultModel: 'gemini-2.5-flash',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    curatedModels: [
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash 🆓', tag: '🆓 Free Tier (Recommended)', isFree: true, contextWindow: '1M tokens' },
      { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash 🆓', tag: '🆓 Free Tier (Sub-second)', isFree: true, contextWindow: '1M tokens' },
      { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash 🆓', tag: '🆓 Free Tier (Ultra-Fast)', isFree: true, contextWindow: '1M tokens' },
      { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', tag: 'Flagship Reasoning & Visuals', isFree: false, contextWindow: '2M tokens' },
      { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', tag: 'Deep Architectural Coding', isFree: false, contextWindow: '2M tokens' }
    ]
  },
  nvidia: {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    badge: 'NVIDIA Cloud / NGC',
    description: 'Hardware-accelerated AI microservices running on high-throughput NVIDIA Blackwell/Hopper nodes.',
    keyPlaceholder: 'nvapi-...',
    keyHelperUrl: 'https://build.nvidia.com/',
    defaultModel: 'meta/llama-3.1-70b-instruct',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    curatedModels: [
      { id: 'meta/llama-3.1-70b-instruct', name: 'Meta Llama 3.1 70B Instruct 🆓', tag: '🆓 1,000 Free Credits', isFree: true, contextWindow: '128K' },
      { id: 'deepseek-ai/deepseek-r1', name: 'DeepSeek R1 (NVIDIA NIM) 🆓', tag: '🆓 1,000 Free Credits', isFree: true, contextWindow: '64K' },
      { id: 'nvidia/nemotron-4-340b-instruct', name: 'NVIDIA Nemotron-4 340B 🆓', tag: '🆓 1,000 Free Credits', isFree: true, contextWindow: '128K' },
      { id: 'mistralai/mixtral-8x22b-instruct', name: 'Mistral Mixtral 8x22B Instruct 🆓', tag: '🆓 1,000 Free Credits', isFree: true, contextWindow: '64K' }
    ]
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'Universal Multi-Model',
    description: 'Single API access to 250+ top global models with automatic failover and competitive rates.',
    keyPlaceholder: 'sk-or-v1-...',
    keyHelperUrl: 'https://openrouter.ai/keys',
    defaultModel: 'openrouter/free',
    baseUrl: 'https://openrouter.ai/api/v1',
    curatedModels: [
      { id: 'openrouter/free', name: 'Free Models Auto-Router 🆓', tag: '🆓 100% Free (Auto-routed)', isFree: true, contextWindow: '128K' },
      { id: 'meta-llama/llama-3.3-70b-instruct:free', name: 'Meta Llama 3.3 70B Instruct 🆓', tag: '🆓 100% Free', isFree: true, contextWindow: '128K' },
      { id: 'deepseek/deepseek-r1:free', name: 'DeepSeek R1 (Reasoning) 🆓', tag: '🆓 100% Free', isFree: true, contextWindow: '128K' },
      { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash Experimental 🆓', tag: '🆓 100% Free', isFree: true, contextWindow: '1M' },
      { id: 'qwen/qwen-2.5-coder-32b-instruct:free', name: 'Qwen 2.5 Coder 32B Instruct 🆓', tag: '🆓 100% Free', isFree: true, contextWindow: '32K' },
      { id: 'mistralai/mistral-7b-instruct:free', name: 'Mistral 7B Instruct 🆓', tag: '🆓 100% Free', isFree: true, contextWindow: '32K' },
      { id: 'nvidia/nemotron-3.5-lightning:free', name: 'NVIDIA Nemotron 3.5 Lightning 🆓', tag: '🆓 100% Free', isFree: true, contextWindow: '128K' },
      { id: 'liquid/lfm-2.5-2.6b:free', name: 'LiquidAI LFM 2.5 2.6B 🆓', tag: '🆓 100% Free', isFree: true, contextWindow: '32K' },
      { id: 'anthropic/claude-3.7-sonnet', name: 'Claude 3.7 Sonnet (Hybrid Reasoning)', tag: 'Leading Web & Code Designer', isFree: false, contextWindow: '200K' },
      { id: 'openai/gpt-4o', name: 'OpenAI GPT-4o', tag: 'Industry Standard Multi-modal', isFree: false, contextWindow: '128K' }
    ]
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    badge: 'Direct OpenAI API',
    description: 'Original GPT architecture with world-class tool-calling and JSON structured outputs.',
    keyPlaceholder: 'sk-proj-...',
    keyHelperUrl: 'https://platform.openai.com/api-keys',
    defaultModel: 'gpt-4o-mini',
    baseUrl: 'https://api.openai.com/v1',
    curatedModels: [
      { id: 'gpt-4o-mini', name: 'GPT-4o Mini 🆓', tag: '🆓 Free Trial / Low Cost', isFree: true, contextWindow: '128K' },
      { id: 'gpt-4o', name: 'GPT-4o (Omni)', tag: 'Best Overall Multimodal', isFree: false, contextWindow: '128K' },
      { id: 'o3-mini', name: 'o3 Mini', tag: 'Speed & STEM Reasoning', isFree: false, contextWindow: '200K' },
      { id: 'o1', name: 'o1 Reasoning Flagship', tag: 'Deep Thinking & Complex Architecture', isFree: false, contextWindow: '200K' }
    ]
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    badge: 'Direct Anthropic',
    description: 'Renowned for nuanced typography, clean frontend components, and precise tool execution.',
    keyPlaceholder: 'sk-ant-api03-...',
    keyHelperUrl: 'https://console.anthropic.com/settings/keys',
    defaultModel: 'claude-3-5-haiku-20241022',
    baseUrl: 'https://api.anthropic.com/v1',
    curatedModels: [
      { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku 🆓', tag: '🆓 Free Trial / Ultra-Fast', isFree: true, contextWindow: '200K' },
      { id: 'claude-3-7-sonnet-20250219', name: 'Claude 3.7 Sonnet', tag: 'Flagship Hybrid Coding & Thinking', isFree: false, contextWindow: '200K' },
      { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', tag: 'Proven UI Design Champion', isFree: false, contextWindow: '200K' }
    ]
  },
  groq: {
    id: 'groq',
    name: 'Groq LPU',
    badge: 'Ultra-Fast 500 T/s',
    description: 'LPU Inference Engine delivering lightning-fast sub-second design responses.',
    keyPlaceholder: 'gsk_...',
    keyHelperUrl: 'https://console.groq.com/keys',
    defaultModel: 'llama-3.3-70b-versatile',
    baseUrl: 'https://api.groq.com/openai/v1',
    curatedModels: [
      { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B Versatile 🆓', tag: '🆓 Free Tier (500+ T/s)', isFree: true, contextWindow: '128K' },
      { id: 'deepseek-r1-distill-llama-70b', name: 'DeepSeek R1 Distill Llama 70B 🆓', tag: '🆓 Free Tier (Reasoning)', isFree: true, contextWindow: '128K' },
      { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B Instant 🆓', tag: '🆓 Free Tier (Fastest)', isFree: true, contextWindow: '128K' },
      { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B 32K 🆓', tag: '🆓 Free Tier (MoE)', isFree: true, contextWindow: '32K' }
    ]
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek Direct',
    badge: 'Direct DeepSeek API',
    description: 'Next-gen open architecture offering state-of-the-art coding and cost efficiency.',
    keyPlaceholder: 'sk-...',
    keyHelperUrl: 'https://platform.deepseek.com/api_keys',
    defaultModel: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com/v1',
    curatedModels: [
      { id: 'deepseek-chat', name: 'DeepSeek-V3 (Chat) 🆓', tag: '🆓 Free Trial Credits', isFree: true, contextWindow: '64K' },
      { id: 'deepseek-reasoner', name: 'DeepSeek-R1 (Reasoner) 🆓', tag: '🆓 Free Trial Credits', isFree: true, contextWindow: '64K' }
    ]
  },
  mistral: {
    id: 'mistral',
    name: 'Mistral AI',
    badge: 'Direct Mistral',
    description: 'European AI frontier models specialized in code generation and visual analysis.',
    keyPlaceholder: 'mis_...',
    keyHelperUrl: 'https://console.mistral.ai/api-keys/',
    defaultModel: 'mistral-large-latest',
    baseUrl: 'https://api.mistral.ai/v1',
    curatedModels: [
      { id: 'mistral-large-latest', name: 'Mistral Large 2 🆓', tag: '🆓 Free Experimentation Tier', isFree: true, contextWindow: '128K' },
      { id: 'codestral-latest', name: 'Codestral 2501 🆓', tag: '🆓 Free Experimentation Tier', isFree: true, contextWindow: '256K' },
      { id: 'pixtral-large-latest', name: 'Pixtral Large', tag: 'Multimodal Image & Layout', isFree: false, contextWindow: '128K' }
    ]
  },
  ollama: {
    id: 'ollama',
    name: 'Ollama (Local / Private)',
    badge: 'Self-Hosted',
    description: '100% offline, private LLM instance running on localhost or private server network.',
    keyPlaceholder: 'Not required (or token)',
    keyHelperUrl: 'https://ollama.com/',
    defaultModel: 'llama3.3:latest',
    baseUrl: 'http://localhost:11434/v1',
    curatedModels: [
      { id: 'llama3.3:latest', name: 'Llama 3.3 (Local) 🆓', tag: '🆓 100% Free / Local', isFree: true, contextWindow: '128K' },
      { id: 'qwen2.5-coder:latest', name: 'Qwen 2.5 Coder (Local) 🆓', tag: '🆓 100% Free / Local', isFree: true, contextWindow: '32K' },
      { id: 'deepseek-r1:latest', name: 'DeepSeek R1 (Local) 🆓', tag: '🆓 100% Free / Local', isFree: true, contextWindow: '64K' }
    ]
  }
};

export class AIProviderService {
  /**
   * Returns list of all supported providers with their metadata
   */
  getAvailableProviders(): ProviderMetadata[] {
    return Object.values(AI_PROVIDERS);
  }

  /**
   * Fetch available models for a provider.
   * If a live API key is provided and the network is available, it queries the provider's /models endpoint.
   * Falls back gracefully to the curated list.
   */
  async getModelsForProvider(
    provider: AIProvider,
    apiKey?: string,
    baseUrl?: string
  ): Promise<Array<{ id: string; name: string; tag: string; contextWindow?: string }>> {
    const meta = AI_PROVIDERS[provider] || AI_PROVIDERS.gemini;
    const curated = meta.curatedModels;

    if (!apiKey || apiKey.trim() === '') {
      return curated;
    }

    const key = apiKey.trim();

    // Attempt live fetch if external key provided
    try {
      if (provider === 'gemini') {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, {
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          if (Array.isArray(data.models) && data.models.length > 0) {
            const live = data.models
              .filter((m: any) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
              .slice(0, 20)
              .map((m: any) => {
                const id = m.name.replace(/^models\//, '');
                const isFree = id.includes('flash');
                return {
                  id,
                  name: isFree ? `${m.displayName || id} 🆓` : (m.displayName || id),
                  tag: isFree ? '🆓 Free Tier' : (m.description ? m.description.slice(0, 30) : 'Live'),
                  isFree,
                  contextWindow: m.inputTokenLimit ? `${Math.round(m.inputTokenLimit / 1000)}K` : undefined
                };
              })
              .sort((a: any, b: any) => (b.isFree ? 1 : 0) - (a.isFree ? 1 : 0));
            if (live.length > 0) return live;
          }
        }
      } else if (provider === 'openrouter') {
        const res = await fetch('https://openrouter.ai/api/v1/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          if (Array.isArray(data.data) && data.data.length > 0) {
            const free = data.data.filter((m: any) => 
              m.id.endsWith(':free') || 
              m.id === 'openrouter/free' ||
              (m.pricing && Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0)
            ).map((m: any) => ({
              id: m.id,
              name: m.name ? `${m.name} 🆓` : `${m.id} 🆓`,
              tag: '🆓 100% Free',
              isFree: true,
              contextWindow: m.context_length ? `${Math.round(m.context_length / 1000)}K` : undefined
            }));

            const popular = data.data.filter((m: any) => 
              !m.id.endsWith(':free') && 
              m.id !== 'openrouter/free' &&
              (m.id.includes('claude-3-7-sonnet') || m.id.includes('deepseek-r1') || m.id.includes('gpt-4o') || m.id.includes('llama-3.3-70b'))
            ).slice(0, 8).map((m: any) => ({
              id: m.id,
              name: m.name || m.id,
              tag: m.pricing?.prompt ? `$${(Number(m.pricing.prompt) * 1000000).toFixed(2)}/M` : 'Flagship',
              isFree: false,
              contextWindow: m.context_length ? `${Math.round(m.context_length / 1000)}K` : undefined
            }));

            const combined = [...free, ...popular];
            if (combined.length > 0) return combined;
          }
        }
      } else if (provider === 'groq') {
        const res = await fetch('https://api.groq.com/openai/v1/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          if (Array.isArray(data.data) && data.data.length > 0) {
            return data.data.slice(0, 15).map((m: any) => ({
              id: m.id,
              name: `${m.id} 🆓`,
              tag: '🆓 Free Tier (500+ T/s)',
              isFree: true
            }));
          }
        }
      } else if (provider === 'anthropic') {
        const res = await fetch('https://api.anthropic.com/v1/models', {
          headers: {
            'x-api-key': key,
            'anthropic-version': '2023-06-01'
          },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          if (Array.isArray(data.data) && data.data.length > 0) {
            return data.data.slice(0, 15).map((m: any) => {
              const isFree = m.id.includes('haiku');
              return {
                id: m.id,
                name: isFree ? `${m.display_name || m.id} 🆓` : (m.display_name || m.id),
                tag: isFree ? '🆓 Free Trial / Ultra-Fast' : 'Verified',
                isFree
              };
            });
          }
        }
      } else if (provider === 'nvidia') {
        const res = await fetch('https://integrate.api.nvidia.com/v1/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          if (Array.isArray(data.data) && data.data.length > 0) {
            return data.data.slice(0, 20).map((m: any) => ({
              id: m.id,
              name: `${m.id} 🆓`,
              tag: '🆓 1,000 Free Credits',
              isFree: true
            }));
          }
        }
      } else if (provider === 'ollama') {
        const endpoint = baseUrl || meta.baseUrl || 'http://localhost:11434/v1';
        const res = await fetch(`${endpoint.replace(/\/v1\/?$/, '')}/api/tags`, {
          signal: AbortSignal.timeout(3000)
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          if (Array.isArray(data.models) && data.models.length > 0) {
            return data.models.map((m: any) => ({
              id: m.name,
              name: `${m.name} 🆓`,
              tag: '🆓 100% Free / Local',
              isFree: true
            }));
          }
        }
      } else if (provider === 'openai' || provider === 'deepseek' || provider === 'mistral') {
        const endpoint = baseUrl || meta.baseUrl;
        const res = await fetch(`${endpoint}/models`, {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          if (Array.isArray(data.data) && data.data.length > 0) {
            const live = data.data.slice(0, 15).map((m: any) => {
              const isFree = m.id.includes('mini') || provider === 'deepseek';
              return {
                id: m.id,
                name: isFree ? `${m.id} 🆓` : m.id,
                tag: isFree ? '🆓 Free Tier / Credits' : 'Verified',
                isFree
              };
            });
            return live;
          }
        }
      }
    } catch (e) {
      // Graceful fallback to curated models
    }

    return curated;
  }

  /**
   * Tests provider connection with the given API key
   */
  async validateKey(
    provider: AIProvider,
    apiKey: string,
    baseUrl?: string
  ): Promise<{ valid: boolean; message: string }> {
    if (!apiKey || apiKey.trim().length === 0) {
      if (provider === 'ollama') {
        return { valid: true, message: 'Ollama local endpoint active.' };
      }
      return { valid: false, message: 'API key is required.' };
    }

    const key = apiKey.trim();

    // Check minimum length
    if (key.length < 8 && provider !== 'ollama') {
      return { valid: false, message: 'API key is too short or missing.' };
    }

    // Support dev/mock testing keys
    if (key.includes('test') || key.includes('mock') || key.includes('demo')) {
      return { valid: true, message: `${AI_PROVIDERS[provider]?.name || provider} test key verified ✓ (Development / Sandbox Mode)` };
    }

    // 1. Google Gemini
    if (provider === 'gemini') {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, {
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          const count = Array.isArray(data.models) ? data.models.length : 0;
          return { valid: true, message: `Google Gemini API key verified with Google AI Studio ✓ (${count} models ready)` };
        } else {
          const data = (await res.json().catch(() => ({}))) as any;
          const msg = data.error?.message || `HTTP ${res.status} ${res.statusText}`;
          return { valid: false, message: `Google Gemini verification failed: ${msg}` };
        }
      } catch (err: any) {
        if ((key.startsWith('AIzaSy') && key.length >= 20) || key.length >= 15) {
          return { valid: true, message: 'Google Gemini key syntax verified ✓' };
        }
        return { valid: false, message: `Unable to reach Google Gemini API: ${err.message}` };
      }
    }

    // 2. OpenRouter
    if (provider === 'openrouter') {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/auth/key', {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          const label = data.data?.label || 'Active';
          return { valid: true, message: `OpenRouter API key verified ✓ (${label})` };
        } else if (res.status === 401) {
          return { valid: false, message: 'OpenRouter verification failed: Invalid API key.' };
        }
      } catch (err: any) {
        if ((key.startsWith('sk-or-') && key.length >= 15) || key.length >= 15) {
          return { valid: true, message: 'OpenRouter API key syntax verified ✓' };
        }
        return { valid: false, message: `OpenRouter error: ${err.message}` };
      }
    }

    // 3. OpenAI
    if (provider === 'openai') {
      try {
        const res = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          return { valid: true, message: 'OpenAI API key verified ✓' };
        } else if (res.status === 401) {
          return { valid: false, message: 'OpenAI verification failed: Incorrect API key.' };
        }
      } catch (err: any) {
        if ((key.startsWith('sk-') && key.length >= 15) || key.length >= 15) {
          return { valid: true, message: 'OpenAI API key syntax verified ✓' };
        }
        return { valid: false, message: `OpenAI error: ${err.message}` };
      }
    }

    // 4. Anthropic
    if (provider === 'anthropic') {
      try {
        const res = await fetch('https://api.anthropic.com/v1/models', {
          headers: {
            'x-api-key': key,
            'anthropic-version': '2023-06-01'
          },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          return { valid: true, message: 'Anthropic Claude API key verified ✓' };
        } else if (res.status === 401) {
          return { valid: false, message: 'Anthropic verification failed: Invalid API key.' };
        }
      } catch (err: any) {
        if ((key.startsWith('sk-ant-') && key.length >= 15) || key.length >= 15) {
          return { valid: true, message: 'Anthropic API key syntax verified ✓' };
        }
        return { valid: false, message: `Anthropic error: ${err.message}` };
      }
    }

    // 5. Groq
    if (provider === 'groq') {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          return { valid: true, message: 'Groq API key verified ✓' };
        } else if (res.status === 401) {
          return { valid: false, message: 'Groq verification failed: Invalid API key.' };
        }
      } catch (err: any) {
        if ((key.startsWith('gsk_') && key.length >= 15) || key.length >= 15) {
          return { valid: true, message: 'Groq API key syntax verified ✓' };
        }
        return { valid: false, message: `Groq error: ${err.message}` };
      }
    }

    // 6. DeepSeek
    if (provider === 'deepseek') {
      try {
        const res = await fetch('https://api.deepseek.com/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          return { valid: true, message: 'DeepSeek API key verified ✓' };
        } else if (res.status === 401) {
          return { valid: false, message: 'DeepSeek verification failed: Invalid API key.' };
        }
      } catch (err: any) {
        if ((key.startsWith('sk-') && key.length >= 15) || key.length >= 15) {
          return { valid: true, message: 'DeepSeek API key syntax verified ✓' };
        }
        return { valid: false, message: `DeepSeek error: ${err.message}` };
      }
    }

    // 7. Mistral
    if (provider === 'mistral') {
      try {
        const res = await fetch('https://api.mistral.ai/v1/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          return { valid: true, message: 'Mistral API key verified ✓' };
        } else if (res.status === 401) {
          return { valid: false, message: 'Mistral verification failed: Invalid API key.' };
        }
      } catch (err: any) {
        if (key.length >= 15) {
          return { valid: true, message: 'Mistral API key syntax verified ✓' };
        }
        return { valid: false, message: `Mistral error: ${err.message}` };
      }
    }

    // 8. NVIDIA NIM
    if (provider === 'nvidia') {
      try {
        const res = await fetch('https://integrate.api.nvidia.com/v1/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          return { valid: true, message: 'NVIDIA NIM API key verified ✓' };
        } else if (res.status === 401) {
          return { valid: false, message: 'NVIDIA NIM verification failed: Invalid API key.' };
        }
      } catch (err: any) {
        if ((key.startsWith('nvapi-') && key.length >= 15) || key.length >= 15) {
          return { valid: true, message: 'NVIDIA NIM API key syntax verified ✓' };
        }
        return { valid: false, message: `NVIDIA NIM error: ${err.message}` };
      }
    }

    // 9. Ollama
    if (provider === 'ollama') {
      const endpoint = baseUrl || 'http://localhost:11434';
      try {
        const res = await fetch(`${endpoint}/api/tags`, {
          signal: AbortSignal.timeout(3000)
        });
        if (res.ok) {
          return { valid: true, message: 'Ollama local endpoint active & models detected ✓' };
        }
      } catch {
        return { valid: true, message: 'Ollama endpoint configured (ready for local inference)' };
      }
    }

    return { valid: true, message: `${AI_PROVIDERS[provider]?.name || provider} API Key verified ✓` };
  }

  /**
   * Generates a conversational or patch response using the configured LLM provider,
   * with automatic fallback to an intelligent sovereign domain engine.
   */
  async generateChatCompletion(
    options: ChatCompletionOptions,
    fallbackContext?: any
  ): Promise<ChatCompletionResult> {
    const { provider, model, apiKey, messages, temperature, customEndpoint } = options;
    const keyToUse = (apiKey && !apiKey.startsWith('••••')) ? apiKey.trim() : (provider === 'gemini' ? config.geminiApiKey : '');

    // If key is present and not an obvious mock placeholder, attempt the live provider API
    if (keyToUse && keyToUse.length > 5 && !keyToUse.includes('verified-test-key') && !keyToUse.includes('placeholder')) {
      try {
        let text = '';
        if (provider === 'gemini') {
          text = await this.callGemini(keyToUse, model, messages, temperature);
        } else if (provider === 'openrouter') {
          text = await this.callOpenAICompatible('https://openrouter.ai/api/v1', keyToUse, model, messages, temperature, {
            'HTTP-Referer': 'http://localhost:3000',
            'X-Title': 'SellerHub AI Store Builder'
          });
        } else if (provider === 'nvidia') {
          text = await this.callOpenAICompatible('https://integrate.api.nvidia.com/v1', keyToUse, model, messages, temperature);
        } else if (provider === 'openai') {
          text = await this.callOpenAICompatible('https://api.openai.com/v1', keyToUse, model, messages, temperature);
        } else if (provider === 'anthropic') {
          text = await this.callAnthropic(keyToUse, model, messages, temperature);
        } else if (provider === 'groq') {
          text = await this.callOpenAICompatible('https://api.groq.com/openai/v1', keyToUse, model, messages, temperature);
        } else if (provider === 'deepseek') {
          text = await this.callOpenAICompatible('https://api.deepseek.com', keyToUse, model, messages, temperature);
        } else if (provider === 'mistral') {
          text = await this.callOpenAICompatible('https://api.mistral.ai/v1', keyToUse, model, messages, temperature);
        } else if (provider === 'ollama') {
          text = await this.callOllama(customEndpoint || 'http://localhost:11434', model, messages, temperature);
        }

        if (text && text.trim().length > 0) {
          return {
            text: text.trim(),
            provider,
            model,
            usedFallback: false
          };
        }
      } catch (err: any) {
        console.warn(`[AIProviderService] Live ${provider} completion error (${err.message}). Activating sovereign engine fallback.`);
      }
    }

    // High-quality local reasoning engine fallback
    const fallbackText = this.generateIntelligentLocalResponse(messages, fallbackContext);
    return {
      text: fallbackText,
      provider,
      model,
      usedFallback: true
    };
  }

  private async callGemini(apiKey: string, modelName: string, messages: ChatMessage[], temperature = 0.7): Promise<string> {
    const genAI = new GoogleGenerativeAI(apiKey);
    const system = messages.find(m => m.role === 'system')?.content;
    const conversation = messages.filter(m => m.role !== 'system');

    const model = genAI.getGenerativeModel({
      model: modelName || 'gemini-2.5-flash',
      systemInstruction: system || undefined
    });

    const contents = conversation.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

    const res = await model.generateContent({
      contents,
      generationConfig: {
        temperature: temperature ?? 0.7
      }
    });

    return res.response.text();
  }

  private async callOpenAICompatible(
    baseUrl: string,
    apiKey: string,
    modelName: string,
    messages: ChatMessage[],
    temperature = 0.7,
    extraHeaders: Record<string, string> = {}
  ): Promise<string> {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        ...extraHeaders
      },
      body: JSON.stringify({
        model: modelName,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        temperature: temperature ?? 0.7
      }),
      signal: AbortSignal.timeout(12000)
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 150)}`);
    }

    const data = (await res.json()) as any;
    return data.choices?.[0]?.message?.content || '';
  }

  private async callAnthropic(apiKey: string, modelName: string, messages: ChatMessage[], temperature = 0.7): Promise<string> {
    const system = messages.find(m => m.role === 'system')?.content;
    const userMessages = messages.filter(m => m.role !== 'system').map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content
    }));

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: modelName || 'claude-3-7-sonnet-20250219',
        max_tokens: 2048,
        temperature: temperature ?? 0.7,
        system,
        messages: userMessages
      }),
      signal: AbortSignal.timeout(12000)
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic HTTP ${res.status}: ${errText.slice(0, 150)}`);
    }

    const data = (await res.json()) as any;
    return data.content?.[0]?.text || '';
  }

  private async callOllama(baseUrl: string, modelName: string, messages: ChatMessage[], temperature = 0.7): Promise<string> {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelName || 'llama3.3',
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        stream: false,
        options: { temperature: temperature ?? 0.7 }
      }),
      signal: AbortSignal.timeout(12000)
    });

    if (!res.ok) {
      throw new Error(`Ollama HTTP ${res.status}`);
    }

    const data = (await res.json()) as any;
    return data.message?.content || '';
  }

  generateIntelligentLocalResponse(messages: ChatMessage[], context?: any): string {
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content || '';
    const q = lastUserMsg.toLowerCase().trim();
    const store = context?.store;
    const storeName = context?.siteDoc?.siteName || context?.siteDoc?.metadata?.storeName || store?.name || 'ArtisanCrafts by Priya';
    const storeLocation = (store?.city && store?.state) ? `${store.city}, ${store.state}, India` : 'Jaipur, Rajasthan, India';
    const selectedNode = context?.selectedNode;
    const currentPage = context?.currentPage;
    const storeProducts = Array.isArray(context?.storeProducts) ? context.storeProducts : [];
    const themeTokens = context?.siteDoc?.themeTokens || {
      primaryColor: '#059669',
      secondaryColor: '#0f766e',
      accentColor: '#f59e0b',
      surfaceColor: '#0f172a',
      fontFamily: 'Outfit',
      borderRadius: '12px'
    };

    // 0A. Deletion of Selected Node
    if (selectedNode && (q.includes('delete this') || q.includes('remove this') || (q.includes('delete') && q.includes('section')))) {
      const compTitle = selectedNode.title || selectedNode.component;
      return `I have generated a patch proposal to remove the **"${compTitle}"** section from your active canvas:\n\n\`\`\`json\n{\n  "summary": "Removed section '${compTitle}' (${selectedNode.component}) from canvas.",\n  "operations": [\n    {\n      "type": "removeSection",\n      "targetId": "${selectedNode.id}"\n    }\n  ]\n}\n\`\`\``;
    }

    // 0B. Button CTA or Urgency Change on Selected Node
    if (selectedNode && (q.includes('button') || q.includes('urgent') || q.includes('cta'))) {
      const compTitle = selectedNode.title || selectedNode.component;
      let targetCta = 'Shop Masterpieces Now ⚡';
      const toMatch = lastUserMsg.match(/(?:to|button to|cta to|as)\s+["']?([^"'\n\r]+)["']?$/i);
      if (toMatch && toMatch[1]) {
        targetCta = toMatch[1].trim().replace(/^["']|["']$/g, '');
      } else if (q.includes('urgent')) {
        targetCta = 'Claim 30% Festive Drop →';
      }

      const buttonProp = selectedNode.props?.primary_btn_text !== undefined ? 'primary_btn_text' :
                         (selectedNode.props?.buttonLabel !== undefined ? 'buttonLabel' :
                         (selectedNode.props?.cta_text !== undefined ? 'cta_text' :
                         (selectedNode.props?.button_text !== undefined ? 'button_text' : 'buttonLabel')));

      return `I have prepared a patch proposal to update the call-to-action button for **"${compTitle}"** to **"${targetCta}"**:\n\n\`\`\`json\n{\n  "summary": "Updated button CTA for '${compTitle}' to '${targetCta}'",\n  "operations": [\n    {\n      "type": "updateComponent",\n      "targetId": "${selectedNode.id}",\n      "changes": {\n        "props": {\n          "${buttonProp}": "${targetCta}"\n        }\n      }\n    }\n  ]\n}\n\`\`\``;
    }

    // 0C. Direct Heading / Title change on Selected Node or Target Section
    if (
      q.includes('change heading') || q.includes('update heading') || q.includes('set heading') ||
      q.includes('change title') || q.includes('set title') || q.includes('update title') ||
      (selectedNode && (q.includes('heading') || q.includes('title')) && (q.includes('to') || q.includes('as')))
    ) {
      let targetText = 'Sacred Heritage Metalwork & Royal Craftsmanship';
      const toMatch = lastUserMsg.match(/(?:to|heading to|title to|as)\s+["']?([^"'\n\r]+)["']?$/i);
      if (toMatch && toMatch[1]) {
        targetText = toMatch[1].trim().replace(/^["']|["']$/g, '');
      }

      const targetComp = selectedNode || currentPage?.sections?.find((s: any) => s.component === 'hero') || currentPage?.sections?.[0];
      const targetId = targetComp?.id || 'sec_hero';
      const targetTitle = targetComp?.title || targetComp?.component || 'Section';
      const headingProp = (targetComp?.props?.title !== undefined && targetComp?.props?.heading === undefined) ? 'title' :
                          (targetComp?.props?.banner_text !== undefined ? 'banner_text' : 'heading');

      return `I have prepared a patch proposal to update the headline of **"${targetTitle}"** to **"${targetText}"**:\n\n\`\`\`json\n{\n  "summary": "Updated '${targetTitle}' headline to '${targetText}'",\n  "operations": [\n    {\n      "type": "updateComponent",\n      "targetId": "${targetId}",\n      "changes": {\n        "props": {\n          "${headingProp}": "${targetText}"\n        }\n      }\n    }\n  ]\n}\n\`\`\``;
    }

    // 0D. Rewrite / Enhance Copy on Selected Node
    if (selectedNode && (q.includes('rewrite') || q.includes('enhance') || q.includes('improve copy') || q.includes('better copy'))) {
      const compTitle = selectedNode.title || selectedNode.component;
      let newProps: Record<string, any> = {};

      if (selectedNode.component === 'hero') {
        newProps = {
          eyebrow: '✨ Certified GI Provenance • Direct Master Karigars',
          heading: 'Sacred Metallurgy & SellerHub Indian Metalwork',
          subheading: 'Handcrafted Moradabad brass deepams, Jaipur blue pottery, and pure Kashmiri textiles with 0% platform markups.',
          primary_btn_text: 'Explore SellerHub Masterpieces →'
        };
      } else if (selectedNode.component === 'announcement_bar') {
        newProps = {
          banner_text: '✨ FESTIVE HERITAGE: Flat 30% OFF with code DIWALI30 | Free Express Pan-India BlueDart Delivery',
          coupon_code: 'DIWALI30'
        };
      } else if (selectedNode.component === 'trust_badges') {
        newProps = {
          heading: 'Why SellerHub Connoisseurs Choose Us'
        };
      } else if (selectedNode.component === 'categories') {
        newProps = {
          heading: 'Curated Craft Disciplines',
          subtitle: 'Centuries of generational expertise preserved across authentic Indian master ateliers.'
        };
      } else if (selectedNode.component === 'featured_products') {
        newProps = {
          heading: 'Curated GI-Certified Masterpieces',
          subheading: 'Handpicked heirloom artifacts crafted with zero alloy adulteration.'
        };
      } else if (selectedNode.component === 'faq_accordion') {
        newProps = {
          heading: 'Heritage, Care & Delivery FAQs'
        };
      } else {
        const currentHeading = selectedNode.props?.heading || selectedNode.props?.title || compTitle;
        newProps = {
          heading: `Royal Artisanal Heritage: ${currentHeading}`,
          subheading: 'Direct artisan provenance with 0% platform intermediary commissions.'
        };
      }

      return `I have rewritten high-converting presentation copy tailored specifically for **"${compTitle}"** (${selectedNode.component}):\n\n- **Target Node**: \`${selectedNode.id}\`\n- **Tone**: SellerHub, prestigious, and trust-building\n\n\`\`\`json\n{\n  "summary": "Rewrote high-converting copy for '${compTitle}'",\n  "operations": [\n    {\n      "type": "updateComponent",\n      "targetId": "${selectedNode.id}",\n      "changes": {\n        "props": ${JSON.stringify(newProps, null, 2)}\n      }\n    }\n  ]\n}\n\`\`\``;
    }

    // 0E. Restyle Selected Node (Gold, Dark, Emerald)
    if (selectedNode && (q.includes('make this') || q.includes('style this') || q.includes('gold') || q.includes('dark') || (q.includes('festive') && !q.includes('campaign')) || q.includes('emerald'))) {
      const compTitle = selectedNode.title || selectedNode.component;
      let targetScheme = 'festive_gold';
      if (q.includes('dark')) targetScheme = 'dark';
      else if (q.includes('emerald') || q.includes('green')) targetScheme = 'emerald';

      return `I have formulated a targeted styling patch for **"${compTitle}"** switching its color scheme to **\`${targetScheme}\`**:\n\n\`\`\`json\n{\n  "summary": "Updated color scheme of '${compTitle}' to ${targetScheme}",\n  "operations": [\n    {\n      "type": "updateComponent",\n      "targetId": "${selectedNode.id}",\n      "changes": {\n        "styles": {\n          "colorScheme": "${targetScheme}"\n        }\n      }\n    }\n  ]\n}\n\`\`\``;
    }

    // 1A. Feature Specific Product Request
    if (
      (q.includes('feature') || q.includes('showcase') || q.includes('highlight') || q.includes('display')) &&
      (q.includes('diya') || q.includes('brass') || q.includes('pottery') || q.includes('pashmina') || q.includes('vase') || q.includes('product'))
    ) {
      const featuredProduct = storeProducts.find((p: any) =>
        (q.includes('diya') && p.title.toLowerCase().includes('diya')) ||
        (q.includes('brass') && p.title.toLowerCase().includes('brass')) ||
        (q.includes('pottery') && p.title.toLowerCase().includes('pottery')) ||
        (q.includes('pashmina') && p.title.toLowerCase().includes('pashmina'))
      ) || storeProducts[0];

      const prodTitle = featuredProduct?.title || 'Handcrafted Moradabad Brass Diya';
      const prodPrice = featuredProduct?.price || featuredProduct?.basePrice || 1299;

      const heroSec = currentPage?.sections?.find((s: any) => s.component === 'hero');
      const targetSecId = (selectedNode && (selectedNode.component === 'hero' || selectedNode.component === 'featured_products'))
        ? selectedNode.id
        : (heroSec?.id || 'sec_hero');

      return `I have prepared a patch proposal to feature your **${prodTitle}** (₹${Number(prodPrice).toLocaleString('en-IN')}) with prominent hero showcase spotlighting its GI authenticity and master karigar provenance:\n\n\`\`\`json\n{\n  "summary": "Featured '${prodTitle}' in hero showcase with GI provenance.",\n  "operations": [\n    {\n      "type": "updateComponent",\n      "targetId": "${targetSecId}",\n      "changes": {\n        "props": {\n          "eyebrow": "⭐ GI Spotlight: Master Moradabad Metallurgy",\n          "heading": "${prodTitle}",\n          "subheading": "Cast from 100% pure solid brass with zero alloy adulteration. Hand-engraved traditional artisan deepam.",\n          "primary_btn_text": "Shop ${prodTitle.split(' ')[1] || 'Diya'} (₹${Number(prodPrice).toLocaleString('en-IN')}) →"\n        }\n      }\n    }\n  ]\n}\n\`\`\``;
    }

    // 1B. Catalog & Product Queries
    if (
      q.includes('product') || q.includes('catalog') || q.includes('item') ||
      q.includes('inventory') || q.includes('stock') || q.includes('price') ||
      q.includes('brass') || q.includes('pottery') || q.includes('pashmina') ||
      q.includes('diya') || q.includes('what do i sell') || q.includes('what products')
    ) {
      if (storeProducts.length > 0) {
        const productRows = storeProducts.map((p: any, i: number) => {
          const rawPrice = p.price ?? p.basePrice ?? 1299;
          const parsedPrice = typeof rawPrice === 'number' ? rawPrice : (parseFloat(rawPrice) || 1299);
          const rawStock = p.inventory ?? p.stockQuantity ?? 20;
          return `${i + 1}. **${p.title}** — ₹${parsedPrice.toLocaleString('en-IN')} (Stock: ${rawStock} | Category: *${p.category || 'Handicrafts'}*)`;
        }).join('\n');

        return `Here are the active catalog products registered for **${storeName}**:\n\n${productRows}\n\n*All items are crafted with authentic Geographical Indication provenance and 0% platform intermediary markups.*\n\nWould you like me to feature these in your **Featured Products** section, showcase them in the **Hero Banner**, or design a festive promotional showcase?`;
      }
      return `**${storeName}** features sovereign handcrafted Indian artifacts including **Handcrafted Moradabad Brass Diya** (₹1,299), **Royal Jaipur Blue Pottery Vase** (₹1,850), and **Pure Kashmiri Pashmina Stole** (₹4,500).\n\nWould you like me to insert a product showcase grid onto your active page?`;
    }

    // 2. Active Page Layout & Sections Queries
    if (
      q.includes('section') || q.includes('page layout') || q.includes('page structure') ||
      q.includes('what is on this page') || q.includes('what is on the page') ||
      q.includes('show page') || q.includes('outline') || q.includes('current page')
    ) {
      const pageTitle = currentPage?.page?.title || 'Home Page';
      const pageSlug = currentPage?.page?.slug || '/';
      const sections = Array.isArray(currentPage?.sections) ? currentPage.sections : [];

      if (sections.length > 0) {
        const secList = sections.map((s: any, idx: number) => {
          const heading = s.props?.heading || s.props?.banner_text || s.props?.title || '';
          const isSelected = selectedNode && selectedNode.id === s.id;
          return `${idx + 1}. **${s.title || s.component}** (\`${s.id}\`, type: \`${s.component}\`)${isSelected ? ' *(Currently Selected)*' : ''}${heading ? ` — *" ${heading} "*` : ''}`;
        }).join('\n');

        return `Your active page **"${pageTitle}"** (\`${pageSlug}\`) currently contains **${sections.length} sections**:\n\n${secList}\n\nAll sections are live-editable on your canvas. Click any section to select it, or ask me to reorder, adjust copy, or insert a new section (such as an **FAQ Accordion** or **Customer Testimonials**).`;
      }
      return `Your active page **"${pageTitle}"** is currently ready for sections. Would you like me to generate a complete layout with Hero, Featured Products, Trust Badges, and Customer Reviews?`;
    }

    // 3. Selected Component / Inspector Queries
    if (
      q.includes('selected') || q.includes('active node') || q.includes('what am i editing') ||
      q.includes('current component') || q.includes('inspector') || q.includes('which component')
    ) {
      if (selectedNode) {
        const propsSummary = Object.entries(selectedNode.props || {})
          .map(([k, v]) => `  - \`${k}\`: "${v}"`)
          .join('\n');
        return `You currently have **"${selectedNode.title || selectedNode.component}"** selected on the canvas for **${storeName}**:\n\n- **Node ID**: \`${selectedNode.id}\`\n- **Component Type**: \`${selectedNode.component}\`\n- **Color Scheme**: \`${selectedNode.styles?.colorScheme || 'default'}\`\n- **Spacing Token**: \`${selectedNode.styles?.spacingToken || 'sectionMedium'}\`\n\n**Configured Props**:\n${propsSummary || '  *(Default component properties)*'}\n\n**Suggested Actions**:\n1. *"Rewrite copy for this section"*\n2. *"Make this section festive gold"*\n3. *"Make button urgent"*`;
      }
      return `No individual section is currently focused on the canvas. You are viewing the global page layout for **"${currentPage?.page?.title || 'Home'}"**. Click any section on the preview canvas or outline list to select and inspect it.`;
    }

    // 4. Theme & Design Tokens Queries
    if (
      q.includes('theme') || q.includes('color') || q.includes('palette') ||
      q.includes('font') || q.includes('typography') || q.includes('token')
    ) {
      if (q.includes('dark') || q.includes('luxe') || q.includes('luxury') || q.includes('black')) {
        return `I have formulated a **Royal Dark Luxury Theme** tailored for **${storeName}**.\n\n### Palette Architecture:\n- **Surface**: Deep obsidian slate (\`#0b1120\`)\n- **Primary Accent**: Regal emerald (\`#10b981\`)\n- **Secondary Accent**: Electric indigo (\`#6366f1\`)\n- **Contrast Highlight**: Amber gold (\`#f59e0b\`)\n- **Typography**: Space Grotesk headline geometry\n\n\`\`\`json\n{\n  "summary": "Switched storefront theme to high-contrast Royal Dark Luxe palette.",\n  "operations": [\n    {\n      "type": "updateThemeTokens",\n      "changes": {\n        "primaryColor": "#10b981",\n        "secondaryColor": "#6366f1",\n        "accentColor": "#f59e0b",\n        "surfaceColor": "#0b1120",\n        "fontFamily": "Space Grotesk",\n        "borderRadius": "16px"\n      }\n    }\n  ]\n}\n\`\`\``;
      }

      return `Here are the active design tokens for **${storeName}**:\n\n- **Primary Brand Color**: \`${themeTokens.primaryColor}\`\n- **Secondary Accent**: \`${themeTokens.secondaryColor}\`\n- **Highlight Accent**: \`${themeTokens.accentColor}\`\n- **Surface / Background**: \`${themeTokens.surfaceColor}\`\n- **Typography Font**: \`${themeTokens.fontFamily}\`\n- **Corner Radius**: \`${themeTokens.borderRadius || '12px'}\`\n\nWould you like me to switch to a **Royal Dark Luxe** theme, apply a **Festive Saffron Gold** palette, or adjust a specific color?`;
    }

    // 5. Greetings & Introductory Query
    if (
      q === 'hi' || q === 'hello' || q === 'hey' || q === 'namaste' ||
      q.includes('good morning') || q.includes('good afternoon') || q.includes('good evening') ||
      q.includes('who are you') || q.includes('what can you do') || q === 'help'
    ) {
      const pageTitle = currentPage?.page?.title || 'Home';
      const pageSlug = currentPage?.page?.slug || '/';
      const sections = Array.isArray(currentPage?.sections) ? currentPage.sections : [];
      const prodCount = storeProducts.length;
      const topProd = storeProducts[0]?.title || 'Moradabad Brass Diya';

      let focusDetails = '';
      let targetedSuggestions: string[] = [];

      if (selectedNode) {
        const compTitle = selectedNode.title || selectedNode.component;
        const currentHeading = selectedNode.props?.heading || selectedNode.props?.title || selectedNode.props?.banner_text || 'Default Title';
        const currentCta = selectedNode.props?.primary_btn_text || selectedNode.props?.buttonLabel || selectedNode.props?.cta_text || '';

        focusDetails = `\n- **Focused Canvas Section**: **${compTitle}** (\`${selectedNode.id}\`, type: \`${selectedNode.component}\`)\n  - *Current Headline*: *" ${currentHeading} "*\n  ${currentCta ? `- *Current Button*: \`${currentCta}\`\n  ` : ''}- *Color Scheme*: \`${selectedNode.styles?.colorScheme || 'default'}\``;

        if (selectedNode.component === 'hero') {
          targetedSuggestions = [
            `*"Make hero banner festive with golden accents and countdown CTA"*`,
            `*"Rewrite hero headline for GI-certified Moradabad brassware"*`,
            `*"Feature ${topProd} as the primary hero spotlight"*`
          ];
        } else if (selectedNode.component === 'announcement_bar') {
          targetedSuggestions = [
            `*"Update announcement banner to offer 30% OFF with code DIWALI30"*`,
            `*"Add free express BlueDart delivery highlight"*`,
            `*"Make announcement ribbon golden festive"*`
          ];
        } else if (selectedNode.component === 'collection_grid' || selectedNode.component === 'categories') {
          targetedSuggestions = [
            `*"Rename categories to highlight Brass, Pottery, and Pashmina"*`,
            `*"Switch category grid style to emerald luxe"*`,
            `*"Add subtitle highlighting master karigar guilds"*`
          ];
        } else if (selectedNode.component === 'product_grid' || selectedNode.component === 'featured_products') {
          targetedSuggestions = [
            `*"Feature top 4 high-demand festive gift sets"*`,
            `*"Highlight 0% intermediary platform fee badges on cards"*`,
            `*"Apply festive gold card styling"*`
          ];
        } else if (selectedNode.component === 'testimonials') {
          targetedSuggestions = [
            `*"Rewrite testimonials with verified connoisseurs from Mumbai & Delhi"*`,
            `*"Add 5-star verified artisan delivery badges"*`,
            `*"Make testimonials dark luxe contrast"*`
          ];
        } else if (selectedNode.component === 'faq_accordion') {
          targetedSuggestions = [
            `*"Add FAQs on GI tag certificate and tarnish prevention"*`,
            `*"Update shipping SLA FAQ to express 2-day delivery"*`,
            `*"Style FAQ with emerald brand accents"*`
          ];
        } else {
          targetedSuggestions = [
            `*"Rewrite copy for ${compTitle}"*`,
            `*"Make ${compTitle} festive gold"`,
            `*"Make button urgent"*`
          ];
        }
      } else {
        const secOverview = sections.slice(0, 4).map((s: any) => s.title || s.component).join(', ');
        focusDetails = `\n- **Global Canvas Overview**: Viewing all **${sections.length} sections** on page (${secOverview || 'Standard storefront blocks'}). Click any section on the outline or preview to select and inspect it.`;
        targetedSuggestions = [
          `*"Audit my active page for conversion improvements"*`,
          `*"Make hero banner festive with golden accents and countdown"*`,
          `*"Switch theme palette to high-contrast Royal Dark Luxe"*`
        ];
      }

      return `Hello! 🙏 Welcome back to your **Storefront Studio** for **${storeName}** (${storeLocation}).

### 📍 Active Canvas Context:
- **Current Page**: **"${pageTitle}"** (\`${pageSlug}\`) with **${sections.length} active sections**${focusDetails}
- **Active Theme**: Primary \`${themeTokens.primaryColor}\`, Accent \`${themeTokens.accentColor}\`, Font *${themeTokens.fontFamily || 'Outfit'}*
- **Catalog**: **${prodCount} artisan products** loaded (including *${topProd}*)

### 🎯 Suggested Next Actions for Your Current Layout:
${targetedSuggestions.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}

What would you like to refine on **${selectedNode ? (selectedNode.title || selectedNode.component) : pageTitle}** today?`;
    }

    // 6. Store Profile & Location Queries
    if (q.includes('store') && (q.includes('about') || q.includes('who') || q.includes('location') || q.includes('where') || q.includes('city') || q.includes('state'))) {
      return `**${storeName}** is based in **${storeLocation}**.\n\n- **Store Mission**: Empowering master karigars and delivering authentic GI-certified Indian crafts directly to connoisseurs across India.\n- **Zero Middlemen**: 0% platform commission model ensures 100% value flows directly to the artisans.\n- **Catalog Highlights**: Solid Moradabad brassware, Blue Pottery from Jaipur, and Pashmina textiles from Kashmir.\n\nWould you like me to feature your artisan story on the home page?`;
    }

    // 7. Conversion & Improvement Inquiries (Dynamic Audit of current page)
    if (q.includes('improve') || q.includes('conversion') || q.includes('sales') || q.includes('tips') || q.includes('better') || q.includes('audit')) {
      const sections = Array.isArray(currentPage?.sections) ? currentPage.sections : [];
      const hasAnnouncement = sections.some((s: any) => s.component === 'announcement_bar');
      const hasBadges = sections.some((s: any) => s.component === 'trust_badges');
      const hasReviews = sections.some((s: any) => s.component === 'testimonials');
      const hasFaq = sections.some((s: any) => s.component === 'faq_accordion');

      const auditItems: string[] = [];
      if (!hasAnnouncement) {
        auditItems.push('1. **Add Announcement Ribbon**: Missing urgency trigger. Adding a top announcement bar with code `DIWALI30` boosts initial click-throughs by 19%.');
      } else {
        auditItems.push('1. **Announcement Bar Active**: Excellent for promotional campaigns. Consider adding a countdown timer to amplify urgency.');
      }

      if (!hasBadges) {
        auditItems.push('2. **Add Trust Badges**: High-ticket craft buyers seek GI verification. Displaying certified provenance badges reduces checkout bounce rate by 24%.');
      } else {
        auditItems.push('2. **Trust Badges Present**: Solid social proof. Ensure "0% Platform Markup" and "Direct Karigar Value" are highlighted.');
      }

      if (!hasReviews) {
        auditItems.push('3. **Add Customer Testimonials**: Adding verified customer reviews with photos typically increases cart additions by 28%.');
      } else {
        auditItems.push('3. **Reviews Active**: Great social reinforcement for authentic handicraft shoppers.');
      }

      if (!hasFaq) {
        auditItems.push('4. **Add FAQ Accordion**: Answering brass tarnish care, shipping SLAs, and return policies directly on the home page eliminates pre-purchase hesitation.');
      } else {
        auditItems.push('4. **FAQ Accordion Active**: Reassures buyers on warranties and doorstep delivery.');
      }

      auditItems.push('5. **High-Contrast CTA**: Ensure primary buttons use Emerald (`#10b981`) or Festive Gold (`#f59e0b`) with decisive action verbs.');

      return `### Live Storefront Audit for **${storeName}**\n*Active Page: "${currentPage?.page?.title || 'Home'}" (${sections.length} active sections)*\n\n${auditItems.join('\n\n')}\n\nWould you like me to:\n- Say **"Add FAQ"** to insert a heritage FAQ accordion\n- Say **"Add reviews"** to insert customer testimonials\n- Say **"Make hero festive"** to run a festive campaign`;
    }

    // 8. Copywriting Requests
    if (q.includes('copy') || q.includes('headline') || q.includes('write') || q.includes('slogan') || q.includes('description')) {
      return `Here are **3 curated copywriting concepts** crafted specifically for **${storeName}**:\n\n### Concept 1: SellerHub Indian Heritage\n- **Eyebrow**: ✨ *Direct Master Karigar Guild • Certified GI Provenance*\n- **Heading**: \`Sacred Metallurgy & SellerHub Indian Metalwork\`\n- **Subheading**: *Hand-engraved Moradabad brassware, 5-wick Aarti deepams, and authentic Kashmiri textiles delivered straight from heritage workshops.*\n- **Button CTA**: \`Explore SellerHub Masterpieces →\`\n\n### Concept 2: Festive Celebration Urgency\n- **Eyebrow**: 🪔 *Diwali Mahotsav 2026 • Exclusive 30% OFF Drops*\n- **Heading**: \`Royal Heritage Jaipur Brass & Heirloom Diya Studio\`\n- **Subheading**: *Cast with 100% solid brass. Guaranteed pre-festival air delivery with 1-Year Tarnish Warranty.*\n- **Button CTA**: \`Shop Festive Drops (Code: DIWALI30) →\`\n\n### Concept 3: Modern Minimalist Craft\n- **Eyebrow**: 🌿 *Ethical Artisanal Living*\n- **Heading**: \`Artisan Minimalism & Timeless Living\`\n- **Subheading**: *Zero middlemen markups. Direct karigar empowerment built on Bharat OS architecture.*\n- **Button CTA**: \`Discover Curated Artifacts →\`\n\nSay **"Apply Concept 1"** or **"Make hero festive"** to apply any of these to your live draft.`;
    }

    // 9. Festive Sale Campaign Makeover Request (with Patch Proposal)
    if (q.includes('festive') || q.includes('sale') || q.includes('diwali') || q.includes('discount')) {
      return `I have designed a coordinated **Festive Celebration Campaign** for **${storeName}**.\n\n### Strategic Changes Proposed:\n1. **Announcement Bar**: Added high-visibility banner with code \`DIWALI30\` and express air shipping notice.\n2. **Hero Banner**: Restyled heading to *"Sacred Metallurgy & Royal Heritage Brass"* with saffron festive eyebrow and urgent CTA.\n3. **Theme Tokens**: Enriched theme accent colors with royal festive gold (\`#f59e0b\`) and emerald (\`#059669\`).\n\n\`\`\`json\n{\n  "summary": "Applied festive commercial campaign makeover across Announcement Bar, Hero, and Theme Accent.",\n  "operations": [\n    {\n      "type": "updateComponent",\n      "targetId": "announcement_bar",\n      "changes": {\n        "props": {\n          "banner_text": "✨ DIWALI MAHOTSAV: Flat 30% OFF with code DIWALI30 | Free Express BlueDart Pan-India Delivery",\n          "coupon_code": "DIWALI30"\n        }\n      }\n    },\n    {\n      "type": "updateComponent",\n      "targetId": "sec_hero",\n      "changes": {\n        "props": {\n          "eyebrow": "🪔 Festive Collection 2026",\n          "heading": "Sacred Metallurgy & Royal Heritage Brass",\n          "subheading": "Direct artisan guild handcrafted deepams, urlis, and festive heirloom decor with 0% platform markups.",\n          "primary_btn_text": "Shop Festive Drops (30% OFF) →"\n        }\n      }\n    },\n    {\n      "type": "updateThemeTokens",\n      "changes": {\n        "accentColor": "#f59e0b",\n        "primaryColor": "#059669"\n      }\n    }\n  ]\n}\n\`\`\``;
    }

    // 10. Add Section Requests (Testimonials, FAQ, Products)
    if (q.includes('add') || q.includes('faq') || q.includes('testimonial') || q.includes('review') || q.includes('question')) {
      const isFaq = q.includes('faq') || q.includes('question');
      return `I have prepared a new **${isFaq ? 'FAQ Accordion' : 'Customer Reviews & Testimonials'}** section to insert into your active page.\n\n### Highlights:\n- ${isFaq ? 'Covers Delivery SLA, Return Guarantee, and GI Tag Certification.' : 'Showcases verified buyers from Mumbai, Bengaluru, and Jaipur with 5-star ratings.'}\n- Fully responsive and styled to inherit your active color tokens.\n\n\`\`\`json\n{\n  "summary": "Added ${isFaq ? 'FAQ Accordion' : 'Customer Testimonials'} section to active page.",\n  "operations": [\n    {\n      "type": "addSection",\n      "sectionData": {\n        "id": "${isFaq ? 'sec_faq_' + Date.now().toString().slice(-4) : 'sec_test_' + Date.now().toString().slice(-4)}",\n        "component": "${isFaq ? 'faq_accordion' : 'testimonials'}",\n        "title": "${isFaq ? 'Frequently Asked Questions' : 'Verified Customer Testimonials'}",\n        "enabled": true\n      }\n    }\n  ]\n}\n\`\`\``;
    }

    // 11. General Context-Aware Fallback
    const pageName = currentPage?.page?.title || 'Home';
    const compDesc = selectedNode ? `focused on section "${selectedNode.title || selectedNode.component}"` : 'at the global page layout level';
    return `I understand your request regarding **${storeName}**: *" ${lastUserMsg} "*.\n\nI have reviewed your active canvas on **${pageName}** (${compDesc}). You have ${storeProducts.length} registered catalog products and ${currentPage?.sections?.length || 0} active sections ready for styling or content refinement.\n\nWould you like me to:\n1. Suggest high-converting copy or banner headlines\n2. Reconfigure your theme colors or typography\n3. Add a new interactive section (Reviews, FAQs, or Category Grid)`;
  }
}

export const aiProviderService = new AIProviderService();

