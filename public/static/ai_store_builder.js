/**
 * Sovereign AI Hybrid Storefront Builder & Code Studio (Client Controller)
 * 
 * Provides:
 * - 4-Mode Studio: Visual Builder, Code Workspace, Immutable Revisions, Commerce Readiness
 * - Live Responsive Canvas with Device Viewports (Desktop, Tablet, Mobile)
 * - Section Outline & Layer Tree with Reorder & Delete
 * - Component Registry & Dynamic Inspector
 * - Docked AI Copilot with Reversible Patch Proposals & Diff Summaries
 * - Virtual File Tree & Isolated Sandboxed Compiler
 * - Revision History & One-Click Atomic Rollback
 * - Commerce Readiness Diagnostics with Deep Links
 */

(function () {
  'use strict';

  // Curated AI Providers Metadata & High-Performance Model Catalog
  const AI_PROVIDERS_META = {
    gemini: {
      name: 'Google Gemini',
      badge: 'Official Google AI',
      desc: 'High-speed multimodal foundation models with deep visual and reasoning capabilities.',
      helpUrl: 'https://aistudio.google.com/app/apikey',
      placeholder: 'AIzaSy...',
      defaultModel: 'gemini-2.5-flash',
      models: [
        { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash 🆓', badge: '🆓 Free Tier (Recommended)', isFree: true },
        { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash 🆓', badge: '🆓 Free Tier (Sub-second)', isFree: true },
        { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash 🆓', badge: '🆓 Free Tier (Ultra-Fast)', isFree: true },
        { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', badge: 'Flagship Reasoning & Visuals', isFree: false },
        { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', badge: 'Deep Architectural Coding', isFree: false }
      ]
    },
    nvidia: {
      name: 'NVIDIA NIM',
      badge: 'NVIDIA Cloud / NGC',
      desc: 'Hardware-accelerated AI microservices running on high-throughput NVIDIA Blackwell/Hopper nodes.',
      helpUrl: 'https://build.nvidia.com/',
      placeholder: 'nvapi-...',
      defaultModel: 'meta/llama-3.1-70b-instruct',
      models: [
        { id: 'meta/llama-3.1-70b-instruct', name: 'Meta Llama 3.1 70B Instruct 🆓', badge: '🆓 1,000 Free Credits', isFree: true },
        { id: 'deepseek-ai/deepseek-r1', name: 'DeepSeek R1 (NVIDIA NIM) 🆓', badge: '🆓 1,000 Free Credits', isFree: true },
        { id: 'nvidia/nemotron-4-340b-instruct', name: 'NVIDIA Nemotron-4 340B 🆓', badge: '🆓 1,000 Free Credits', isFree: true },
        { id: 'mistralai/mixtral-8x22b-instruct', name: 'Mistral Mixtral 8x22B Instruct 🆓', badge: '🆓 1,000 Free Credits', isFree: true }
      ]
    },
    openrouter: {
      name: 'OpenRouter',
      badge: 'Universal Multi-Model',
      desc: 'Single API access to 250+ top global models with automatic failover and competitive rates.',
      helpUrl: 'https://openrouter.ai/keys',
      placeholder: 'sk-or-v1-...',
      defaultModel: 'openrouter/free',
      models: [
        { id: 'openrouter/free', name: 'Free Models Auto-Router 🆓', badge: '🆓 100% Free (Auto-routed)', isFree: true },
        { id: 'meta-llama/llama-3.3-70b-instruct:free', name: 'Meta Llama 3.3 70B Instruct 🆓', badge: '🆓 100% Free', isFree: true },
        { id: 'deepseek/deepseek-r1:free', name: 'DeepSeek R1 (Reasoning) 🆓', badge: '🆓 100% Free', isFree: true },
        { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash Experimental 🆓', badge: '🆓 100% Free', isFree: true },
        { id: 'qwen/qwen-2.5-coder-32b-instruct:free', name: 'Qwen 2.5 Coder 32B Instruct 🆓', badge: '🆓 100% Free', isFree: true },
        { id: 'mistralai/mistral-7b-instruct:free', name: 'Mistral 7B Instruct 🆓', badge: '🆓 100% Free', isFree: true },
        { id: 'nvidia/nemotron-3.5-lightning:free', name: 'NVIDIA Nemotron 3.5 Lightning 🆓', badge: '🆓 100% Free', isFree: true },
        { id: 'liquid/lfm-2.5-2.6b:free', name: 'LiquidAI LFM 2.5 2.6B 🆓', badge: '🆓 100% Free', isFree: true },
        { id: 'anthropic/claude-3.7-sonnet', name: 'Claude 3.7 Sonnet (Hybrid Reasoning)', badge: 'Leading Web & Code Designer', isFree: false },
        { id: 'openai/gpt-4o', name: 'OpenAI GPT-4o', badge: 'Industry Standard Multi-modal', isFree: false }
      ]
    },
    openai: {
      name: 'OpenAI',
      badge: 'Direct OpenAI API',
      desc: 'Original GPT architecture with world-class tool-calling and JSON structured outputs.',
      helpUrl: 'https://platform.openai.com/api-keys',
      placeholder: 'sk-proj-...',
      defaultModel: 'gpt-4o-mini',
      models: [
        { id: 'gpt-4o-mini', name: 'GPT-4o Mini 🆓', badge: '🆓 Free Trial / Low Cost', isFree: true },
        { id: 'gpt-4o', name: 'GPT-4o (Omni)', badge: 'Best Overall Multimodal', isFree: false },
        { id: 'o3-mini', name: 'o3 Mini', badge: 'Speed & STEM Reasoning', isFree: false },
        { id: 'o1', name: 'o1 Reasoning Flagship', badge: 'Deep Thinking & Complex Architecture', isFree: false }
      ]
    },
    anthropic: {
      name: 'Anthropic Claude',
      badge: 'Direct Anthropic',
      desc: 'Renowned for nuanced typography, clean frontend components, and precise tool execution.',
      helpUrl: 'https://console.anthropic.com/settings/keys',
      placeholder: 'sk-ant-api03-...',
      defaultModel: 'claude-3-5-haiku-20241022',
      models: [
        { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku 🆓', badge: '🆓 Free Trial / Ultra-Fast', isFree: true },
        { id: 'claude-3-7-sonnet-20250219', name: 'Claude 3.7 Sonnet', badge: 'Flagship Hybrid Coding & Thinking', isFree: false },
        { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', badge: 'Proven UI Design Champion', isFree: false }
      ]
    },
    groq: {
      name: 'Groq LPU',
      badge: 'Ultra-Fast 500 T/s',
      desc: 'LPU Inference Engine delivering lightning-fast sub-second design responses.',
      helpUrl: 'https://console.groq.com/keys',
      placeholder: 'gsk_...',
      defaultModel: 'llama-3.3-70b-versatile',
      models: [
        { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B Versatile 🆓', badge: '🆓 Free Tier (500+ T/s)', isFree: true },
        { id: 'deepseek-r1-distill-llama-70b', name: 'DeepSeek R1 Distill Llama 70B 🆓', badge: '🆓 Free Tier (Reasoning)', isFree: true },
        { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B Instant 🆓', badge: '🆓 Free Tier (Fastest)', isFree: true },
        { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B 32K 🆓', badge: '🆓 Free Tier (MoE)', isFree: true }
      ]
    },
    deepseek: {
      name: 'DeepSeek Direct',
      badge: 'Direct DeepSeek API',
      desc: 'Next-gen open architecture offering state-of-the-art coding and cost efficiency.',
      helpUrl: 'https://platform.deepseek.com/api_keys',
      placeholder: 'sk-...',
      defaultModel: 'deepseek-chat',
      models: [
        { id: 'deepseek-chat', name: 'DeepSeek-V3 (Chat) 🆓', badge: '🆓 Free Trial Credits', isFree: true },
        { id: 'deepseek-reasoner', name: 'DeepSeek-R1 (Reasoner) 🆓', badge: '🆓 Free Trial Credits', isFree: true }
      ]
    },
    mistral: {
      name: 'Mistral AI',
      badge: 'Direct Mistral',
      desc: 'European AI frontier models specialized in code generation and visual analysis.',
      helpUrl: 'https://console.mistral.ai/api-keys/',
      placeholder: 'mis_...',
      defaultModel: 'mistral-large-latest',
      models: [
        { id: 'mistral-large-latest', name: 'Mistral Large 2 🆓', badge: '🆓 Free Experimentation Tier', isFree: true },
        { id: 'codestral-latest', name: 'Codestral 2501 🆓', badge: '🆓 Free Experimentation Tier', isFree: true },
        { id: 'pixtral-large-latest', name: 'Pixtral Large', badge: 'Multimodal Image & Layout', isFree: false }
      ]
    },
    ollama: {
      name: 'Ollama (Local / Private)',
      badge: 'Self-Hosted',
      desc: '100% offline, private LLM instance running on localhost or private server network.',
      helpUrl: 'https://ollama.com/',
      placeholder: 'Not required (or token)',
      defaultModel: 'llama3.3:latest',
      models: [
        { id: 'llama3.3:latest', name: 'Llama 3.3 (Local) 🆓', badge: '🆓 100% Free / Local', isFree: true },
        { id: 'qwen2.5-coder:latest', name: 'Qwen 2.5 Coder (Local) 🆓', badge: '🆓 100% Free / Local', isFree: true },
        { id: 'deepseek-r1:latest', name: 'DeepSeek R1 (Local) 🆓', badge: '🆓 100% Free / Local', isFree: true }
      ]
    }
  };

  // State Management
  const state = {
    storeId: 'artisancrafts',
    activeTab: 'visual', // 'visual' | 'code' | 'revisions' | 'readiness' | 'presets'
    activePageSlug: '/',
    activeViewport: 'desktop', // 'desktop' | 'tablet' | 'mobile'
    selectedNodeId: 'sec_hero',
    siteDoc: null,
    draftVersion: 0,
    components: [],
    readiness: null,
    revisions: [],
    virtualFiles: [],
    activeFileIndex: 0,
    compilerOutput: null,
    isCompiling: false,
    isAiGenerating: false,
    currentModalProvider: 'gemini',
    modelsByProvider: {},
    keysByProvider: {},
    aiConfig: {
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      temperature: 0.7,
      apiKey: ''
    },
    availableProviders: [],
    availableModels: [],
    aiMessages: [
      {
        role: 'assistant',
        content: '✨ Sovereign AI Architect ready. Select any component on canvas or prompt me to style banners, add sections, or customize theme tokens.'
      }
    ],
    pendingProposal: null,
    history: []
  };

  // 1. Initialize Store Builder Data
  async function initStoreBuilder(storeId = 'artisancrafts') {
    state.storeId = storeId;
    try {
      const res = await fetch(`/api/builder/project/${storeId}`);
      const data = await res.json();
      if (data.success) {
        state.siteDoc = data.siteDoc;
        state.draftVersion = Number(data.project?.draftVersion || 0);
        state.readiness = data.readiness;
        state.components = data.components || [];

        // Cache in IndexedDB for offline access
        if (window.offlineStorage && data.siteDoc) {
          window.offlineStorage.saveDraftSiteDoc(storeId, data.siteDoc).catch(() => {});
        }
        
        // Also fetch revisions, virtual files, and AI config in background
        loadRevisions();
        loadVirtualFiles();
        loadAiConfig();
        renderPageDropdown();
      } else if (window.offlineStorage) {
        const localDoc = await window.offlineStorage.getDraftSiteDoc(storeId);
        if (localDoc) {
          state.siteDoc = localDoc;
          console.log('[StoreBuilder] Hydrated from offline IndexedDB cache');
        }
      }
    } catch (e) {
      console.warn('[StoreBuilder] Network unavailable, checking offline cache:', e.message);
      if (window.offlineStorage) {
        const localDoc = await window.offlineStorage.getDraftSiteDoc(storeId);
        if (localDoc) {
          state.siteDoc = localDoc;
          console.log('[StoreBuilder] Hydrated from offline IndexedDB cache');
        }
      }
      loadAiConfig();
    }
  }

  async function loadRevisions() {
    try {
      const res = await fetch(`/api/builder/project/${state.storeId}/revisions`);
      const data = await res.json();
      if (data.success) {
        state.revisions = data.revisions || [];
        renderRevisionsList();
      }
    } catch (e) {
      console.warn('[StoreBuilder] Revisions load error:', e);
    }
  }

  async function loadVirtualFiles() {
    try {
      const res = await fetch(`/api/builder/project/${state.storeId}/files`);
      const data = await res.json();
      if (data.success) {
        state.virtualFiles = data.files || [];
        renderFileTree();
        renderActiveFileContent();
      }
    } catch (e) {
      console.warn('[StoreBuilder] Files load error:', e);
    }
  }

  // 2. Tab Switching
  window.switchStoreBuilderTab = function (tab) {
    state.activeTab = tab;
    const tabs = ['visual', 'code', 'revisions', 'readiness', 'presets'];
    tabs.forEach(t => {
      const btn = document.getElementById(`sb-tab-btn-${t}`);
      const pane = document.getElementById(`sb-pane-${t}`);
      if (btn) {
        if (t === tab) {
          btn.className = 'px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer';
        } else {
          btn.className = 'px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-1.5 transition-all cursor-pointer';
        }
      }
      if (pane) {
        pane.classList.toggle('hidden', t !== tab);
      }
    });

    if (tab === 'code' && state.virtualFiles.length === 0) {
      loadVirtualFiles();
    } else if (tab === 'revisions') {
      loadRevisions();
    }
  };

  // 3. Viewport Breakpoints
  window.setStoreBuilderViewport = function (mode) {
    state.activeViewport = mode;
    const iframe = document.getElementById('sb-canvas-iframe');
    const container = document.getElementById('sb-canvas-wrapper');
    const modes = ['desktop', 'tablet', 'mobile'];

    modes.forEach(m => {
      const btn = document.getElementById(`sb-vp-btn-${m}`);
      if (btn) {
        btn.classList.toggle('bg-emerald-500/20', m === mode);
        btn.classList.toggle('text-emerald-500', m === mode);
        btn.classList.toggle('border-emerald-500/40', m === mode);
      }
    });

    if (container) {
      if (mode === 'desktop') {
        container.style.maxWidth = '100%';
      } else if (mode === 'tablet') {
        container.style.maxWidth = '768px';
      } else if (mode === 'mobile') {
        container.style.maxWidth = '375px';
      }
    }
  };

  // 4. Page Selector & Management
  function renderPageDropdown() {
    const select = document.getElementById('sb-page-selector-dropdown');
    if (!select || !state.siteDoc?.pages) return;

    select.innerHTML = state.siteDoc.pages.map(p => {
      const isSelected = p.page.slug === state.activePageSlug;
      const icon = p.page.slug === '/' ? '🏠' : (p.page.slug.includes('login') ? '🔐' : (p.page.slug.includes('register') ? '📝' : '📄'));
      return `<option value="${p.page.slug}" ${isSelected ? 'selected' : ''} class="bg-slate-900">${icon} ${p.page.title} (${p.page.slug})</option>`;
    }).join('');
  }

  window.addNewStoreBuilderPage = async function (title, slug) {
    if (!state.siteDoc) return;
    if (!title || !slug) {
      title = prompt("Enter new page title (e.g. 'Our Story', 'Craft FAQ', 'Lookbook'):");
      if (!title || !title.trim()) return;
      title = title.trim();
      const defaultSlug = '/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      slug = prompt("Enter page slug (URL path):", defaultSlug);
      if (!slug || !slug.trim()) return;
      slug = slug.trim();
    }
    if (!slug.startsWith('/')) slug = '/' + slug;

    // Check if duplicate slug
    if (state.siteDoc.pages.some(p => p.page.slug === slug)) {
      alert(`A page with slug "${slug}" already exists.`);
      return;
    }

    const newPage = {
      schemaVersion: 1,
      page: { kind: 'page', slug, title },
      seo: { title: `${title} | ${state.siteDoc.siteName || 'Store'}`, description: `Explore ${title} on ${state.siteDoc.siteName || 'Store'}.` },
      sections: [
        {
          id: `sec_hero_${Date.now()}`,
          component: 'hero',
          componentVersion: 1,
          title: `${title} Hero Showcase`,
          props: {
            eyebrow: 'Exclusive Sovereign Feature',
            heading: title,
            body: `Discover authentic sovereign craft, direct artisan provenance, and zero middleman markups for ${title}.`,
            buttonLabel: 'Explore Drops →',
            buttonTarget: { kind: 'home' },
            secondaryButtonLabel: 'Direct UPI 0% Fee ⚡',
            image: '/static/hero-studio-art.svg'
          },
          styles: { colorScheme: 'dark' },
          metadata: { hidden: false }
        },
        {
          id: `sec_faq_${Date.now()}`,
          component: 'faq_accordion',
          componentVersion: 1,
          title: `${title} Details`,
          props: {
            heading: `${title} Details & FAQ`,
            caption: 'Direct Karigar Transparency'
          },
          styles: {},
          metadata: { hidden: false }
        }
      ]
    };

    state.siteDoc.pages.push(newPage);
    state.activePageSlug = slug;
    triggerAutosave();
    renderPageDropdown();
    window.setStoreBuilderPage(slug);
    showToast(`Page "${title}" created successfully! ✓`);
  };

  window.setStoreBuilderPage = function (slug) {
    state.activePageSlug = slug;
    const iframe = document.getElementById('sb-canvas-iframe');
    if (iframe) {
      iframe.src = `/api/builder/render/${state.storeId}?pageId=${encodeURIComponent(slug)}&t=${Date.now()}`;
    }
    renderOutlineList();
    renderPageDropdown();
  };

  // 5. Canvas Node Selection & Inspector
  window.selectBuilderNode = function (nodeId) {
    state.selectedNodeId = nodeId;
    const outlineItems = document.querySelectorAll('.sb-outline-item');
    outlineItems.forEach(el => {
      el.classList.toggle('ring-2', el.getAttribute('data-node-id') === nodeId);
      el.classList.toggle('ring-emerald-500', el.getAttribute('data-node-id') === nodeId);
    });

    // Update AI Copilot Selected Context Chip
    const contextChip = document.getElementById('sb-ai-context-node');
    if (contextChip) {
      if (nodeId) {
        let nodeTitle = nodeId;
        if (state.siteDoc) {
          for (const page of state.siteDoc.pages) {
            const f = page.sections.find(s => s.id === nodeId);
            if (f) {
              nodeTitle = `${f.title || f.component} (${f.component})`;
              break;
            }
          }
        }
        contextChip.innerHTML = `<span class="material-symbols-outlined text-[11px] text-emerald-400">check_circle</span> <span>Selected: ${nodeTitle}</span> <button onclick="window.clearBuilderNodeSelection(event)" class="ml-1 text-slate-400 hover:text-white" title="Deselect section">✕</button>`;
      } else {
        contextChip.innerHTML = `<span class="material-symbols-outlined text-[11px] text-slate-400">layers</span> <span>Global Page Context</span>`;
      }
    }

    renderInspectorProps(nodeId);
  };

  window.clearBuilderNodeSelection = function (e) {
    if (e) e.stopPropagation();
    state.selectedNodeId = null;
    const outlineItems = document.querySelectorAll('.sb-outline-item');
    outlineItems.forEach(el => {
      el.classList.remove('ring-2', 'ring-emerald-500');
    });
    const contextChip = document.getElementById('sb-ai-context-node');
    if (contextChip) {
      contextChip.innerHTML = `<span class="material-symbols-outlined text-[11px] text-slate-400">layers</span> <span>Global Page Context</span>`;
    }
    renderInspectorProps(null);
  };

  window.promptAiForNode = function (nodeId) {
    if (nodeId) {
      window.selectBuilderNode(nodeId);
    }
    const input = document.getElementById('sb-ai-prompt-input');
    if (input) {
      let nodeTitle = 'this section';
      if (state.siteDoc && nodeId) {
        for (const page of state.siteDoc.pages) {
          const f = page.sections.find(s => s.id === nodeId);
          if (f) {
            nodeTitle = f.title || f.component;
            break;
          }
        }
      }
      input.placeholder = `Prompt AI for ${nodeTitle}: e.g. Rewrite copy, make button urgent, or apply festive gold...`;
      input.focus();
      input.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  // Canvas iframe message bridge
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'SELECT_BUILDER_NODE' && e.data.nodeId) {
      window.selectBuilderNode(e.data.nodeId);
    }
  });

  function renderInspectorProps(nodeId) {
    const pane = document.getElementById('sb-inspector-content');
    if (!pane || !state.siteDoc) return;

    let targetNode = null;
    for (const page of state.siteDoc.pages) {
      const found = page.sections.find(s => s.id === nodeId);
      if (found) {
        targetNode = found;
        break;
      }
    }

    if (!targetNode) {
      pane.innerHTML = `
        <div class="text-center py-12 px-4 text-slate-400">
          <span class="material-symbols-outlined text-4xl mb-2 opacity-50">touch_app</span>
          <p class="text-xs">Click any section on the canvas or outline to edit its properties.</p>
        </div>
      `;
      return;
    }

    const compDef = state.components.find(c => c.type === targetNode.component);
    const props = targetNode.props || {};

    let propsHtml = '';
    for (const [key, val] of Object.entries(props)) {
      if (typeof val === 'object') continue;
      const label = key.replace(/_/g, ' ').toUpperCase();
      propsHtml += `
        <div class="space-y-1.5">
          <label class="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">${label}</label>
          <input type="text" value="${String(val).replace(/"/g, '&quot;')}" 
            oninput="window.updateNodeProp('${targetNode.id}', '${key}', this.value)"
            class="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/50 outline-hidden font-sans" />
        </div>
      `;
    }

    pane.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
          <div>
            <div class="text-xs font-bold text-slate-900 dark:text-white">${targetNode.title || targetNode.component}</div>
            <div class="text-[10px] font-mono text-emerald-500">ID: ${targetNode.id}</div>
          </div>
          <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Active</span>
        </div>

        <div class="space-y-3">
          ${propsHtml || '<p class="text-xs text-slate-400">No editable text props.</p>'}
        </div>

        <div class="pt-4 border-t border-slate-200 dark:border-white/10 space-y-2">
          <div class="text-[10px] font-mono uppercase font-bold text-slate-500">Color Scheme</div>
          <div class="grid grid-cols-2 gap-2">
            <button onclick="window.setNodeStyle('${targetNode.id}', 'colorScheme', 'festive_gold')" class="px-2 py-1.5 rounded-lg border text-xs font-medium ${targetNode.styles?.colorScheme === 'festive_gold' ? 'border-amber-400 bg-amber-400/10 text-amber-400' : 'border-slate-200 dark:border-white/10 text-slate-400'}">🪔 Festive Gold</button>
            <button onclick="window.setNodeStyle('${targetNode.id}', 'colorScheme', 'emerald')" class="px-2 py-1.5 rounded-lg border text-xs font-medium ${targetNode.styles?.colorScheme === 'emerald' ? 'border-emerald-400 bg-emerald-400/10 text-emerald-400' : 'border-slate-200 dark:border-white/10 text-slate-400'}">🟢 Emerald</button>
            <button onclick="window.setNodeStyle('${targetNode.id}', 'colorScheme', 'dark')" class="px-2 py-1.5 rounded-lg border text-xs font-medium ${targetNode.styles?.colorScheme === 'dark' ? 'border-indigo-400 bg-indigo-400/10 text-indigo-400' : 'border-slate-200 dark:border-white/10 text-slate-400'}">🌙 Dark Luxe</button>
            <button onclick="window.setNodeStyle('${targetNode.id}', 'colorScheme', 'light')" class="px-2 py-1.5 rounded-lg border text-xs font-medium ${targetNode.styles?.colorScheme === 'light' ? 'border-slate-400 bg-slate-400/10 text-slate-200' : 'border-slate-200 dark:border-white/10 text-slate-400'}">☀️ Light</button>
          </div>
        </div>

        <div class="pt-3 flex items-center justify-between gap-2">
          <button onclick="window.promptAiForNode('${targetNode.id}')" class="flex-1 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm">
            <span>✨ AI Edit Section</span>
          </button>
          <button onclick="window.deleteNode('${targetNode.id}')" class="px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-500 text-xs font-bold border border-red-500/20" title="Delete section">
            <span class="material-symbols-outlined text-sm">delete</span>
          </button>
        </div>
      </div>
    `;
  }

  window.updateNodeProp = function (nodeId, propKey, value) {
    if (!state.siteDoc) return;
    for (const page of state.siteDoc.pages) {
      const sec = page.sections.find(s => s.id === nodeId);
      if (sec) {
        sec.props[propKey] = value;
        triggerAutosave();
        break;
      }
    }
  };

  window.setNodeStyle = function (nodeId, styleKey, value) {
    if (!state.siteDoc) return;
    for (const page of state.siteDoc.pages) {
      const sec = page.sections.find(s => s.id === nodeId);
      if (sec) {
        if (!sec.styles) sec.styles = {};
        sec.styles[styleKey] = value;
        renderInspectorProps(nodeId);
        triggerAutosave();
        refreshCanvasIframe();
        break;
      }
    }
  };

  window.deleteNode = function (nodeId) {
    if (!confirm('Are you sure you want to remove this section?')) return;
    if (!state.siteDoc) return;
    for (const page of state.siteDoc.pages) {
      page.sections = page.sections.filter(s => s.id !== nodeId);
    }
    renderOutlineList();
    renderInspectorProps(null);
    triggerAutosave();
    refreshCanvasIframe();
  };

  // 6. Section Outline & Reorder
  function renderOutlineList() {
    const list = document.getElementById('sb-sections-outline-list');
    if (!list || !state.siteDoc) return;

    const currentPage = state.siteDoc.pages.find(p => p.page.slug === state.activePageSlug) || state.siteDoc.pages[0];
    if (!currentPage) return;

    list.innerHTML = currentPage.sections.map((sec, idx) => {
      const isSelected = sec.id === state.selectedNodeId;
      return `
        <div data-node-id="${sec.id}" onclick="window.selectBuilderNode('${sec.id}')"
          class="sb-outline-item p-2.5 rounded-xl border ${isSelected ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-500/10' : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.02] hover:border-emerald-500/50'} flex items-center justify-between gap-2 cursor-pointer transition-all">
          <div class="flex items-center gap-2 truncate">
            <span class="material-symbols-outlined text-sm text-slate-400">drag_indicator</span>
            <div class="truncate">
              <div class="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">${sec.title || sec.component}</div>
              <div class="text-[9px] font-mono text-slate-500">${sec.component}</div>
            </div>
          </div>
          <div class="flex items-center gap-1 shrink-0" onclick="event.stopPropagation()">
            <button onclick="window.moveSection('${sec.id}', -1)" class="p-1 text-slate-400 hover:text-white" title="Move Up">↑</button>
            <button onclick="window.moveSection('${sec.id}', 1)" class="p-1 text-slate-400 hover:text-white" title="Move Down">↓</button>
          </div>
        </div>
      `;
    }).join('');
  }

  window.moveSection = function (nodeId, direction) {
    if (!state.siteDoc) return;
    const page = state.siteDoc.pages.find(p => p.page.slug === state.activePageSlug) || state.siteDoc.pages[0];
    const idx = page.sections.findIndex(s => s.id === nodeId);
    if (idx < 0) return;
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= page.sections.length) return;

    const [moved] = page.sections.splice(idx, 1);
    page.sections.splice(newIdx, 0, moved);
    renderOutlineList();
    triggerAutosave();
    refreshCanvasIframe();
  };

  // 7. Add Section from Component Library
  window.addSectionToPage = function (componentType) {
    if (!state.siteDoc) return;
    const page = state.siteDoc.pages.find(p => p.page.slug === state.activePageSlug) || state.siteDoc.pages[0];
    const compDef = state.components.find(c => c.type === componentType);

    const newSection = {
      id: `sec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      component: componentType,
      componentVersion: 1,
      title: compDef ? compDef.name : componentType,
      props: compDef ? { ...compDef.defaultProps } : {},
      styles: {
        colorScheme: 'light',
        borderRadiusToken: 'medium',
        spacingToken: 'sectionMedium'
      }
    };

    page.sections.push(newSection);
    state.selectedNodeId = newSection.id;
    renderOutlineList();
    renderInspectorProps(newSection.id);
    triggerAutosave();
    refreshCanvasIframe();
    showToast(`Added ${newSection.title} to page!`);
  };

  // 8. AI Copilot Chat & Proposal
  function formatChatMessage(text) {
    if (!text) return '';
    let safe = String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Headings
    safe = safe.replace(/^### (.*$)/gim, '<h4 class="font-bold text-emerald-400 mt-2 mb-1">$1</h4>');
    safe = safe.replace(/^## (.*$)/gim, '<h3 class="font-black text-emerald-300 mt-2.5 mb-1">$1</h3>');

    // Bold & italic
    safe = safe.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-white">$1</strong>');
    safe = safe.replace(/\*(.*?)\*/g, '<em class="italic">$1</em>');

    // Inline code
    safe = safe.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-black/40 font-mono text-[11px] text-emerald-300 border border-emerald-500/20">$1</code>');

    // Bullet points
    safe = safe.replace(/^[•\-\*] (.*$)/gim, '<div class="flex items-start gap-1.5 my-0.5"><span class="text-emerald-400 shrink-0">•</span><span>$1</span></div>');

    // Line breaks
    safe = safe.replace(/\n\n/g, '<div class="h-2"></div>');
    safe = safe.replace(/\n/g, '<br/>');

    return safe;
  }

  window.sendStoreBuilderAiPrompt = async function (overridePrompt) {
    const input = document.getElementById('sb-ai-prompt-input');
    const prompt = overridePrompt || (input ? input.value : '');
    if (!prompt.trim()) return;

    // Append user message FIRST so it renders immediately
    state.aiMessages.push({ role: 'user', content: prompt });
    if (input) input.value = '';

    state.isAiGenerating = true;
    updateAiChatUI();

    try {
      const res = await fetch(`/api/builder/project/${state.storeId}/ai`, {
        method: 'POST',
        headers: getBuilderAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          prompt,
          selectedNodeId: state.selectedNodeId,
          pageId: state.activePageSlug,
          history: state.aiMessages,
          aiConfig: state.aiConfig
        })
      });

      const data = await res.json();
      state.isAiGenerating = false;

      if (data.success) {
        state.aiMessages.push({
          role: 'assistant',
          content: data.message
        });

        if (data.proposal) {
          state.pendingProposal = data.proposal;
        }
        if (Array.isArray(data.suggestedQuickActions) && data.suggestedQuickActions.length > 0) {
          state.suggestedQuickActions = data.suggestedQuickActions;
        }
      } else {
        state.aiMessages.push({
          role: 'assistant',
          content: `⚠️ ${data.error || 'Failed to generate proposal'}`
        });
      }
    } catch (e) {
      state.isAiGenerating = false;
      state.aiMessages.push({
        role: 'assistant',
        content: `Error contacting AI Orchestrator: ${e.message}`
      });
    }

    updateAiChatUI();
  };

  window.applyPendingAiProposal = async function () {
    if (!state.pendingProposal) return;
    const prop = state.pendingProposal;

    try {
      const res = await fetch(`/api/builder/project/${state.storeId}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposal: prop })
      });

      const data = await res.json();
      if (data.success) {
        state.siteDoc = data.siteDoc;
        state.pendingProposal = null;
        renderOutlineList();
        renderInspectorProps(state.selectedNodeId);
        refreshCanvasIframe();
        showToast('AI Changes applied successfully! ✓');
        state.aiMessages.push({
          role: 'assistant',
          content: '✅ Changes applied cleanly to your draft storefront.'
        });
        updateAiChatUI();
      }
    } catch (e) {
      alert(`Error applying proposal: ${e.message}`);
    }
  };

  window.discardPendingAiProposal = function () {
    state.pendingProposal = null;
    updateAiChatUI();
  };

  function updateAiChatUI() {
    const list = document.getElementById('sb-ai-chat-messages');
    if (!list) return;

    let html = state.aiMessages.map(msg => `
      <div class="flex items-start gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : ''}">
        <div class="w-6 h-6 rounded-lg ${msg.role === 'user' ? 'bg-indigo-600' : 'bg-emerald-500'} text-slate-950 flex items-center justify-center text-[10px] font-bold shrink-0">
          ${msg.role === 'user' ? 'ME' : 'AI'}
        </div>
        <div class="max-w-[85%] p-2.5 rounded-2xl text-xs leading-relaxed ${msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/10'}">
          ${msg.role === 'user' ? msg.content : formatChatMessage(msg.content)}
        </div>
      </div>
    `).join('');

    if (state.isAiGenerating) {
      const activeModel = state.aiConfig?.selectedModel || state.aiConfig?.model || 'Autonomous Copilot';
      html += `
        <div class="flex items-center gap-2 text-xs text-emerald-400 font-mono py-2">
          <span class="material-symbols-outlined text-sm animate-spin">refresh</span>
          <span>Consulting ${activeModel}...</span>
        </div>
      `;
    }

    if (state.pendingProposal) {
      const p = state.pendingProposal;
      html += `
        <div class="p-3 rounded-2xl bg-gradient-to-br from-emerald-950/40 via-slate-900 to-indigo-950/30 border-2 border-emerald-500/50 space-y-2 mt-2">
          <div class="flex items-center justify-between text-[11px] font-mono">
            <span class="text-emerald-400 font-bold">✨ Proposal: ${p.operations.length} Changes</span>
            <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">Pending Review</span>
          </div>
          <p class="text-xs text-slate-300 font-medium">${p.summary}</p>
          <div class="flex items-center gap-2 pt-1">
            <button onclick="window.applyPendingAiProposal()" class="flex-1 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-sm transition-all cursor-pointer">
              Apply Changes ✓
            </button>
            <button onclick="window.discardPendingAiProposal()" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-300 font-medium text-xs transition-all cursor-pointer">
              Discard ✕
            </button>
          </div>
        </div>
      `;
    }

    if (state.suggestedQuickActions && state.suggestedQuickActions.length > 0 && !state.isAiGenerating) {
      html += `
        <div class="pt-2 pb-1 space-y-1.5">
          <div class="text-[10px] font-mono text-slate-400 uppercase tracking-wider font-semibold">Suggested Quick Actions:</div>
          <div class="flex flex-wrap gap-1.5">
            ${state.suggestedQuickActions.map(action => `
              <button type="button" onclick="window.sendStoreBuilderAiPrompt('${action.replace(/'/g, "\\'")}')"
                class="px-2.5 py-1 rounded-lg text-[11px] bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 transition-all cursor-pointer text-left flex items-center gap-1">
                <span>⚡</span> <span>${action}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    list.innerHTML = html;
    list.scrollTop = list.scrollHeight;
  }

  // 8B. AI Copilot Engine Settings (Multi-Provider, Dynamic Models & Key Vault)
  async function loadAiConfig() {
    try {
      const res = await fetch(`/api/builder/ai-config/${state.storeId}`, {
        headers: getBuilderAuthHeaders(),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success && data.config) {
        state.aiConfig = data.config;
        state.availableProviders = data.providers || Object.keys(AI_PROVIDERS_META);
        state.availableModels = data.models || [];
        if (!state.modelsByProvider) state.modelsByProvider = {};
        if (data.models && data.models.length > 0) {
          state.modelsByProvider[data.config.provider] = data.models;
        }
        updateAiBadge();
      }
    } catch (e) {
      console.warn('[StoreBuilder] AI Config load error:', e);
      updateAiBadge();
    }
  }

  function updateAiBadge() {
    const badge = document.getElementById('sb-ai-badge-text');
    if (!badge) return;
    const provider = state.aiConfig?.provider || 'gemini';
    const model = state.aiConfig?.selectedModel || state.aiConfig?.model || 'gemini-2.5-flash';
    const providerInfo = AI_PROVIDERS_META[provider];
    const provName = providerInfo ? providerInfo.name : provider.toUpperCase();
    badge.textContent = `${provName} · ${model}`;
  }

  function mountAiSettingsModal() {
    let modal = document.getElementById('sb-ai-settings-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'sb-ai-settings-modal';
    modal.className = 'fixed inset-0 z-[200000] hidden items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200';
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('role', 'dialog');
    modal.addEventListener('click', (e) => {
      if (e.target === modal) window.closeAiSettingsModal();
    });

    modal.innerHTML = `
      <div class="w-full max-w-xl rounded-3xl bg-white dark:bg-[#111724] border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        
        <!-- Modal Header -->
        <div class="flex items-center justify-between p-5 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02]">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center font-bold shadow-md shadow-emerald-500/20">
              <span class="material-symbols-outlined text-xl">settings_suggest</span>
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>AI Copilot Engine Settings</span>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 font-bold uppercase">Multi-Provider</span>
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Select LLM provider, enter API key, fetch and select any available model.</p>
            </div>
          </div>
          <button type="button" onclick="window.closeAiSettingsModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-500/20 text-slate-500 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/30 dark:text-slate-400 dark:hover:text-white flex items-center justify-center cursor-pointer transition-all">
            <span class="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <!-- Modal Scrollable Body -->
        <div class="p-6 overflow-y-auto custom-scroll space-y-5 text-xs text-slate-700 dark:text-slate-300">
          
          <!-- Provider Dropdown -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="sb-ai-provider-select" class="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] font-mono">1. Select AI Provider</label>
              <span id="sb-ai-provider-badge" class="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 font-bold">Free Tier Available</span>
            </div>
            <select id="sb-ai-provider-select" onchange="window.onAiProviderChanged(this.value)" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-medium text-xs outline-hidden focus:border-emerald-500 transition-colors cursor-pointer">
              <option value="gemini">Google Gemini (Gemini 2.5 Pro, 2.5 Flash, 2.0 Flash)</option>
              <option value="nvidia">NVIDIA NIM (DeepSeek R1, Llama 3.3 70B, Llama 3.1 405B)</option>
              <option value="openrouter">OpenRouter (Claude 3.7 Sonnet, DeepSeek R1, GPT-4o, Llama 3.3)</option>
              <option value="openai">OpenAI (GPT-4o, GPT-4o-mini, o3-mini)</option>
              <option value="anthropic">Anthropic Claude (Claude 3.7 Sonnet, Claude 3.5 Haiku)</option>
              <option value="groq">Groq (Llama 3.3 70B Versatile, DeepSeek R1 Distill)</option>
              <option value="deepseek">DeepSeek (DeepSeek V3, DeepSeek R1)</option>
              <option value="mistral">Mistral AI (Mistral Large, Codestral)</option>
              <option value="ollama">Ollama Local (Llama 3.3, Qwen 2.5 Coder, Mistral)</option>
            </select>
            <div class="flex items-center justify-between pt-1">
              <span id="sb-ai-provider-desc" class="text-[11px] text-slate-500 dark:text-slate-400">Google Gemini 2.5 Pro &amp; Flash multi-modal reasoning models with high token allowance.</span>
              <a id="sb-ai-key-help-link" href="https://aistudio.google.com/app/apikey" target="_blank" class="text-[11px] font-mono text-emerald-500 hover:underline flex items-center gap-1 shrink-0">
                <span>Get API Key</span>
                <span class="material-symbols-outlined text-xs">open_in_new</span>
              </a>
            </div>
          </div>

          <!-- API Key Input -->
          <div class="space-y-1.5">
            <label for="sb-ai-key-input" class="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] font-mono">2. Provider API Key</label>
            <div class="relative flex items-center">
              <input type="password" id="sb-ai-key-input" placeholder="Enter API Key (e.g. AIzaSy... or sk-or-v1-...)"
                class="w-full pl-3 pr-20 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono text-xs outline-hidden focus:border-emerald-500 transition-colors" />
              <div class="absolute right-2 flex items-center gap-1">
                <button type="button" onclick="window.toggleAiApiKeyVisibility()" class="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white text-xs cursor-pointer" title="Toggle Show/Hide">
                  <span id="sb-ai-eye-icon" class="material-symbols-outlined text-sm">visibility</span>
                </button>
              </div>
            </div>
            <p class="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <span class="material-symbols-outlined text-xs text-emerald-500">lock</span>
              <span>Keys are encrypted &amp; stored in isolated seller preferences. Never exposed to customer browser.</span>
            </p>
          </div>

          <!-- Validate & Fetch Models Action Bar -->
          <div class="p-3 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
            <div>
              <div class="font-bold text-slate-900 dark:text-white text-xs">Verify Key &amp; Query Models</div>
              <div id="sb-ai-fetch-status" class="text-[11px] text-slate-500 dark:text-slate-400">Enter your key above and click Verify Key to test connection.</div>
            </div>
            <button type="button" id="btn-fetch-ai-models" onclick="window.fetchAiProviderModels()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-xs">
              <span id="sb-ai-fetch-spinner" class="material-symbols-outlined text-sm">verified</span>
              <span id="sb-ai-fetch-btn-text">Verify Key</span>
            </button>
          </div>

          <!-- Model Dropdown -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="sb-ai-model-select" class="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] font-mono">3. Select Model</label>
              <label class="flex items-center gap-1.5 cursor-pointer text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500">
                <input type="checkbox" id="sb-ai-only-free" onchange="window.toggleOnlyFreeModels(this.checked)" class="rounded accent-emerald-500 cursor-pointer" />
                <span>🆓 Show Free Tier Only</span>
              </label>
            </div>
            <select id="sb-ai-model-select" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-medium text-xs outline-hidden focus:border-emerald-500 transition-colors cursor-pointer">
              <!-- Dynamically populated with free tier optgroups -->
            </select>
            <p class="text-[10px] text-slate-500 dark:text-slate-400">Select any free tier model (🆓) to build and refine your store without consuming paid tokens.</p>
          </div>

          <!-- Advanced / Optional Config (Base URL, Temperature) -->
          <details class="group rounded-2xl border border-slate-200 dark:border-white/10 p-3 bg-slate-50 dark:bg-white/[0.02]">
            <summary class="font-bold text-slate-900 dark:text-white text-xs cursor-pointer flex items-center justify-between list-none">
              <span class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sm text-slate-400">tune</span>
                <span>Advanced Configuration (Optional)</span>
              </span>
              <span class="material-symbols-outlined text-sm group-open:rotate-180 transition-transform">expand_more</span>
            </summary>
            <div class="pt-3 space-y-3 mt-2 border-t border-slate-200 dark:border-white/10">
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[11px]">
                  <label for="sb-ai-temp-input" class="font-bold">Temperature (Creativity):</label>
                  <span id="sb-ai-temp-val" class="font-mono text-emerald-500 font-bold">0.7</span>
                </div>
                <input type="range" id="sb-ai-temp-input" min="0" max="1" step="0.05" value="0.7" oninput="document.getElementById('sb-ai-temp-val').textContent = this.value" class="w-full accent-emerald-500 cursor-pointer" />
              </div>

              <div class="space-y-1">
                <label for="sb-ai-base-url-input" class="font-bold text-[11px]">Custom API Base URL (e.g. for Ollama / Proxy):</label>
                <input type="text" id="sb-ai-base-url-input" placeholder="https://api.openai.com/v1 or http://localhost:11434/v1" class="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-black/20 border border-slate-300 dark:border-white/10 text-xs font-mono outline-hidden" />
              </div>
            </div>
          </details>

        </div>

        <!-- Modal Footer Actions -->
        <div class="flex items-center justify-between p-4 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02]">
          <button type="button" onclick="window.closeAiSettingsModal()" class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-all cursor-pointer">
            Cancel
          </button>
          <button type="button" id="btn-save-ai-settings" onclick="window.saveAiProviderSettings()" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-md shadow-emerald-500/20 transition-all cursor-pointer">
            <span class="material-symbols-outlined text-sm">save</span>
            <span>Save AI Settings</span>
          </button>
        </div>

      </div>
    `;

    document.body.appendChild(modal);
    return modal;
  }

  window.openAiSettingsModal = function () {
    const modal = mountAiSettingsModal();
    const config = state.aiConfig || { provider: 'gemini', model: 'gemini-2.5-flash', temperature: 0.7 };
    const currentProvider = config.provider || 'gemini';
    state.currentModalProvider = currentProvider;

    const provSelect = document.getElementById('sb-ai-provider-select');
    if (provSelect) {
      provSelect.value = currentProvider;
      updateProviderModalDetails(currentProvider);
    }

    const keyInput = document.getElementById('sb-ai-key-input');
    if (keyInput) {
      const cachedKey = (state.keysByProvider && state.keysByProvider[currentProvider]) || config.apiKey || '';
      keyInput.value = cachedKey;
      keyInput.type = 'password';
    }

    const eyeIcon = document.getElementById('sb-ai-eye-icon');
    if (eyeIcon) eyeIcon.textContent = 'visibility';

    const tempInput = document.getElementById('sb-ai-temp-input');
    const tempVal = document.getElementById('sb-ai-temp-val');
    if (tempInput) {
      tempInput.value = config.temperature !== undefined ? config.temperature : 0.7;
      if (tempVal) tempVal.textContent = tempInput.value;
    }

    const baseUrlInput = document.getElementById('sb-ai-base-url-input');
    if (baseUrlInput) {
      baseUrlInput.value = config.baseUrl || config.customEndpoint || '';
    }

    const selectedModel = config.selectedModel || config.model;
    renderModelOptions(currentProvider, selectedModel);

    // If key exists or Ollama, proactively query models in background
    if ((config.apiKey && config.apiKey.length > 5) || currentProvider === 'ollama') {
      window.fetchAiProviderModels();
    }

    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  };

  window.closeAiSettingsModal = function () {
    const modal = document.getElementById('sb-ai-settings-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      window.closeAiSettingsModal();
    }
  });

  window.toggleAiApiKeyVisibility = function () {
    const keyInput = document.getElementById('sb-ai-key-input');
    const eyeIcon = document.getElementById('sb-ai-eye-icon');
    if (!keyInput) return;
    if (keyInput.type === 'password') {
      keyInput.type = 'text';
      if (eyeIcon) eyeIcon.textContent = 'visibility_off';
    } else {
      keyInput.type = 'password';
      if (eyeIcon) eyeIcon.textContent = 'visibility';
    }
  };

  window.onAiProviderChanged = function (provider) {
    const prevProvider = state.currentModalProvider || (state.aiConfig ? state.aiConfig.provider : 'gemini');

    // Cache previously typed key for previous provider
    const keyInput = document.getElementById('sb-ai-key-input');
    if (!state.keysByProvider) state.keysByProvider = {};
    if (keyInput && prevProvider) {
      state.keysByProvider[prevProvider] = keyInput.value;
    }

    state.currentModalProvider = provider;
    updateProviderModalDetails(provider);

    // Restore key for newly selected provider
    if (keyInput) {
      if (state.keysByProvider[provider] !== undefined) {
        keyInput.value = state.keysByProvider[provider];
      } else if (state.aiConfig && state.aiConfig.provider === provider) {
        keyInput.value = state.aiConfig.apiKey || '';
      } else {
        keyInput.value = '';
      }
    }

    // Determine target model
    const meta = AI_PROVIDERS_META[provider] || AI_PROVIDERS_META['gemini'];
    const activeModel = (state.aiConfig && state.aiConfig.provider === provider)
      ? (state.aiConfig.selectedModel || state.aiConfig.model)
      : (meta ? meta.defaultModel : null);

    // Render the models specifically for THIS provider!
    renderModelOptions(provider, activeModel);

    // Update status text
    const statusText = document.getElementById('sb-ai-fetch-status');
    if (statusText) {
      statusText.innerHTML = `Selected <strong>${meta?.name || provider}</strong>. Enter your API key and click <em>Verify Key</em> to load all live models.`;
    }

    // If we already have a key or for Ollama, auto-query models
    if ((keyInput && keyInput.value.length > 5) || provider === 'ollama') {
      window.fetchAiProviderModels();
    }
  };

  function updateProviderModalDetails(provider) {
    const meta = AI_PROVIDERS_META[provider] || AI_PROVIDERS_META['gemini'];
    const badge = document.getElementById('sb-ai-provider-badge');
    const desc = document.getElementById('sb-ai-provider-desc');
    const helpLink = document.getElementById('sb-ai-key-help-link');
    const keyInput = document.getElementById('sb-ai-key-input');

    if (badge) badge.textContent = meta.badge;
    if (desc) desc.textContent = meta.desc;
    if (helpLink) {
      helpLink.href = meta.helpUrl;
      helpLink.style.display = meta.helpUrl ? 'flex' : 'none';
    }
    if (keyInput) {
      keyInput.placeholder = meta.placeholder;
    }
  }

  function renderModelOptions(provider, selectedModel) {
    const select = document.getElementById('sb-ai-model-select');
    if (!select) return;

    const meta = AI_PROVIDERS_META[provider] || AI_PROVIDERS_META['gemini'];
    let models = [];

    // Check if we have fetched models specifically stored for this provider
    if (state.modelsByProvider && Array.isArray(state.modelsByProvider[provider]) && state.modelsByProvider[provider].length > 0) {
      models = state.modelsByProvider[provider];
    } else if (meta && Array.isArray(meta.models) && meta.models.length > 0) {
      models = meta.models;
    }

    const freeCheckbox = document.getElementById('sb-ai-only-free');
    const onlyFree = freeCheckbox ? freeCheckbox.checked : Boolean(state.onlyFreeModels);

    const isModelFree = (m) => {
      if (m.isFree === true) return true;
      if (typeof m.id === 'string' && (m.id.endsWith(':free') || m.id === 'openrouter/free')) return true;
      const str = `${m.id} ${m.name} ${m.badge || ''} ${m.tag || ''}`.toLowerCase();
      return str.includes('free') || str.includes('🆓') || provider === 'ollama' || provider === 'groq';
    };

    let displayModels = models;
    if (onlyFree) {
      displayModels = models.filter(isModelFree);
      if (displayModels.length === 0) {
        displayModels = models;
      }
    }

    const freeList = displayModels.filter(isModelFree);
    const standardList = displayModels.filter(m => !isModelFree(m));

    let html = '';
    if (freeList.length > 0) {
      html += `<optgroup label="🆓 Free Tier & Zero-Cost Models">`;
      html += freeList.map(m => {
        const isSelected = (m.id === selectedModel);
        const badge = m.tag || m.badge || (m.contextWindow ? `${m.contextWindow}` : '');
        const badgeText = badge ? ` [${badge}]` : ' [🆓 Free]';
        return `<option value="${m.id}" ${isSelected ? 'selected' : ''}>${m.name}${badgeText}</option>`;
      }).join('');
      html += `</optgroup>`;
    }

    if (standardList.length > 0) {
      html += `<optgroup label="✨ Flagship & Enterprise Models">`;
      html += standardList.map(m => {
        const isSelected = (m.id === selectedModel);
        const badge = m.tag || m.badge || (m.contextWindow ? `${m.contextWindow}` : '');
        const badgeText = badge ? ` [${badge}]` : '';
        return `<option value="${m.id}" ${isSelected ? 'selected' : ''}>${m.name}${badgeText}</option>`;
      }).join('');
      html += `</optgroup>`;
    }

    select.innerHTML = html;

    if (selectedModel && displayModels.some(m => m.id === selectedModel)) {
      select.value = selectedModel;
    } else if (displayModels[0]) {
      select.value = displayModels[0].id;
    }
  }

  window.toggleOnlyFreeModels = function (onlyFree) {
    state.onlyFreeModels = onlyFree;
    const provSelect = document.getElementById('sb-ai-provider-select');
    const currentProvider = provSelect ? provSelect.value : (state.currentModalProvider || 'gemini');
    const select = document.getElementById('sb-ai-model-select');
    const currentSelected = select ? select.value : null;
    renderModelOptions(currentProvider, currentSelected);
  };

  function getBuilderAuthHeaders() {
    const headers = {
      'Content-Type': 'application/json',
      'x-store-id': state.storeId
    };
    const token = localStorage.getItem('sellerhub_auth_token') || sessionStorage.getItem('sellerhub_auth_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-seller-token'] = token;
    }
    return headers;
  }

  window.fetchAiProviderModels = async function () {
    const provSelect = document.getElementById('sb-ai-provider-select');
    const keyInput = document.getElementById('sb-ai-key-input');
    const baseUrlInput = document.getElementById('sb-ai-base-url-input');
    const statusText = document.getElementById('sb-ai-fetch-status');
    const spinner = document.getElementById('sb-ai-fetch-spinner');
    const btnText = document.getElementById('sb-ai-fetch-btn-text');

    const provider = provSelect ? provSelect.value : (state.currentModalProvider || 'gemini');
    const apiKey = keyInput ? keyInput.value.trim() : '';
    const baseUrl = baseUrlInput ? baseUrlInput.value.trim() : '';

    if (provider !== 'ollama' && (!apiKey || apiKey.length < 5)) {
      if (statusText) {
        statusText.innerHTML = '<span class="text-rose-500 font-bold">Key Required:</span> Please paste an API key before verifying.';
      }
      if (keyInput) keyInput.focus();
      return;
    }

    if (spinner) {
      spinner.className = 'material-symbols-outlined text-sm animate-spin';
      spinner.textContent = 'refresh';
    }
    if (btnText) btnText.textContent = 'Verifying...';
    if (statusText) statusText.textContent = `Connecting to ${AI_PROVIDERS_META[provider]?.name || provider} & querying models...`;

    try {
      const res = await fetch(`/api/builder/ai-config/${state.storeId}/models`, {
        method: 'POST',
        headers: getBuilderAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ provider, apiKey, baseUrl })
      });
      const data = await res.json();

      if (data.success && data.validation?.valid) {
        if (!state.modelsByProvider) state.modelsByProvider = {};
        const modelsList = (data.models && data.models.length > 0)
          ? data.models
          : (AI_PROVIDERS_META[provider]?.models || []);
        state.modelsByProvider[provider] = modelsList;
        state.availableModels = modelsList;

        if (!state.keysByProvider) state.keysByProvider = {};
        state.keysByProvider[provider] = apiKey;

        const currentSelected = (state.aiConfig?.provider === provider)
          ? (state.aiConfig.selectedModel || state.aiConfig.model)
          : null;
        renderModelOptions(provider, currentSelected || modelsList[0]?.id);

        if (statusText) {
          statusText.innerHTML = `<span class="text-emerald-500 font-bold">✓ Verified!</span> ${data.validation.message || 'Key verified.'} (${modelsList.length} models ready)`;
        }
        showToast(data.validation.message || `API key verified!`);
      } else {
        const errorMsg = data.error || data.validation?.message || (res.status === 401 ? 'Authentication required. Please log in.' : 'Verification failed.');
        if (statusText) {
          statusText.innerHTML = `<span class="text-rose-500 font-bold">Verification Failed:</span> ${errorMsg}`;
        }
        showToast(`Verification failed: ${errorMsg}`);
      }
    } catch (e) {
      if (statusText) {
        statusText.innerHTML = `<span class="text-rose-500 font-bold">Network Error:</span> ${e.message}`;
      }
      showToast(`Network error: ${e.message}`);
    } finally {
      if (spinner) {
        spinner.className = 'material-symbols-outlined text-sm';
        spinner.textContent = 'verified';
      }
      if (btnText) btnText.textContent = 'Verify Key';
    }
  };

  window.saveAiProviderSettings = async function () {
    const provSelect = document.getElementById('sb-ai-provider-select');
    const modelSelect = document.getElementById('sb-ai-model-select');
    const keyInput = document.getElementById('sb-ai-key-input');
    const tempInput = document.getElementById('sb-ai-temp-input');
    const baseUrlInput = document.getElementById('sb-ai-base-url-input');

    const provider = provSelect ? provSelect.value : 'gemini';
    const model = modelSelect ? modelSelect.value : (AI_PROVIDERS_META[provider]?.defaultModel || 'gemini-2.5-flash');
    const apiKey = keyInput ? keyInput.value.trim() : '';
    const temperature = tempInput ? parseFloat(tempInput.value) : 0.7;
    const baseUrl = baseUrlInput ? baseUrlInput.value.trim() : '';

    const saveBtn = document.getElementById('btn-save-ai-settings');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin">refresh</span> Saving...';
    }

    try {
      const res = await fetch(`/api/builder/ai-config/${state.storeId}`, {
        method: 'POST',
        headers: getBuilderAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          provider,
          model,
          selectedModel: model,
          apiKey,
          temperature,
          baseUrl,
          customEndpoint: baseUrl
        })
      });

      const data = await res.json();
      if (data.success && data.config) {
        state.aiConfig = data.config;
        if (!state.modelsByProvider) state.modelsByProvider = {};
        if (data.models && data.models.length > 0) {
          state.modelsByProvider[provider] = data.models;
        }
        updateAiBadge();
        window.closeAiSettingsModal();

        const provName = AI_PROVIDERS_META[provider]?.name || provider.toUpperCase();
        showToast(`AI engine set to ${provName} (${model}) ✓`);

        state.aiMessages.push({
          role: 'assistant',
          content: `⚙️ **AI Engine Updated**: Configured **${provName}** with model \`${model}\`. All subsequent prompt suggestions and theme restyling will run through this model.`
        });
        updateAiChatUI();
      } else {
        alert(`Failed to save settings: ${data.error || 'Unknown error'}`);
      }
    } catch (e) {
      alert(`Save error: ${e.message}`);
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<span class="material-symbols-outlined text-sm">save</span> <span>Save AI Settings</span>';
      }
    }
  };

  // 9. Code Studio & Isolated Compiler
  function renderFileTree() {
    const tree = document.getElementById('sb-code-file-tree');
    if (!tree) return;

    tree.innerHTML = state.virtualFiles.map((file, idx) => {
      const isSelected = idx === state.activeFileIndex;
      return `
        <button onclick="window.selectVirtualFile(${idx})"
          class="w-full text-left px-3 py-1.5 rounded-lg text-xs font-mono truncate flex items-center gap-2 ${isSelected ? 'bg-emerald-500/20 text-emerald-400 font-bold' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}">
          <span class="material-symbols-outlined text-sm">${file.path.endsWith('.css') ? 'style' : (file.path.endsWith('.json') ? 'data_object' : 'code')}</span>
          <span class="truncate">${file.path}</span>
        </button>
      `;
    }).join('');
  }

  window.selectVirtualFile = function (idx) {
    state.activeFileIndex = idx;
    renderFileTree();
    renderActiveFileContent();
  };

  function renderActiveFileContent() {
    const editor = document.getElementById('sb-code-editor-textarea');
    const pathBadge = document.getElementById('sb-code-active-file-path');
    const file = state.virtualFiles[state.activeFileIndex];
    if (editor && file) {
      editor.value = file.content;
      editor.readOnly = file.readOnly;
    }
    if (pathBadge && file) {
      pathBadge.textContent = `${file.path} ${file.readOnly ? '(Read-Only Generated)' : '(Editable Override)'}`;
    }
  }

  window.runStoreCompiler = async function () {
    state.isCompiling = true;
    const outputConsole = document.getElementById('sb-compiler-output');
    if (outputConsole) {
      outputConsole.textContent = '⏳ Compiling virtual file tree inside isolated sandbox...\nValidating syntax, references, and security guardrails...';
    }

    try {
      const activeFile = state.virtualFiles[state.activeFileIndex];
      const editor = document.getElementById('sb-code-editor-textarea');
      const customFiles = [];
      if (activeFile && !activeFile.readOnly && editor) {
        customFiles.push({
          filePath: activeFile.path.replace('src/custom/', ''),
          content: editor.value
        });
      }

      const res = await fetch(`/api/builder/project/${state.storeId}/compile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customFiles })
      });

      const result = await res.json();
      state.isCompiling = false;

      if (outputConsole) {
        if (result.success) {
          outputConsole.textContent = `✅ Build Succeeded cleanly!\nArtifact Hash: ${result.artifactHash}\nBundle Size: ${result.bundleSizeKb} KB\nBuild Duration: ${result.buildTimeMs}ms\nVirtual Files: ${result.files?.length || 0}\nGuardrails: PASSED (Zero commerce leaks)`;
        } else {
          outputConsole.textContent = `❌ Build Failed with ${result.errors.length} error(s):\n${result.errors.join('\n')}`;
        }
      }
    } catch (e) {
      state.isCompiling = false;
      if (outputConsole) {
        outputConsole.textContent = `❌ Compiler Execution Error: ${e.message}`;
      }
    }
  };

  // 10. Publishing & Rollback
  window.publishStorefrontRelease = async function () {
    if (!confirm('Publish immutable release to live storefront?')) return;

    try {
      const res = await fetch(`/api/builder/project/${state.storeId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: 'Published from Build Store Studio',
          authorId: 'seller-admin'
        })
      });

      const data = await res.json();
      if (data.success) {
        showToast('🚀 Storefront Release Published Live!');
        loadRevisions();
      } else {
        alert(`Publish failed: ${data.error}`);
      }
    } catch (e) {
      alert(`Publish error: ${e.message}`);
    }
  };

  function renderRevisionsList() {
    const list = document.getElementById('sb-revisions-timeline');
    if (!list) return;

    if (state.revisions.length === 0) {
      list.innerHTML = `<div class="p-4 text-xs text-slate-400">No revisions recorded yet. Publish or save a snapshot to create one.</div>`;
      return;
    }

    list.innerHTML = state.revisions.map((rev, idx) => {
      const isLatest = idx === 0;
      return `
        <div class="p-3.5 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white">${rev.changeSummary}</span>
              ${isLatest ? '<span class="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-400 font-bold">CURRENT LIVE</span>' : ''}
            </div>
            <div class="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              ID: ${rev.id} • Hash: ${rev.contentHash.substring(0, 10)}... • Author: ${rev.author} • ${new Date(rev.createdAt).toLocaleString()}
            </div>
          </div>
          <button onclick="window.rollbackToRevision('${rev.id}')" class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all self-start sm:self-auto cursor-pointer">
            <span class="material-symbols-outlined text-sm">history</span>
            <span>Rollback ⟲</span>
          </button>
        </div>
      `;
    }).join('');
  }

  window.rollbackToRevision = async function (revId) {
    if (!confirm(`Are you sure you want to atomically roll back to revision "${revId}"?`)) return;

    try {
      const res = await fetch(`/api/builder/project/${state.storeId}/rollback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revisionId: revId })
      });

      const data = await res.json();
      if (data.success) {
        state.siteDoc = data.siteDoc;
        showToast(`Rolled back successfully to ${revId}!`);
        renderOutlineList();
        renderInspectorProps(null);
        refreshCanvasIframe();
        loadRevisions();
      } else {
        alert(`Rollback failed: ${data.error}`);
      }
    } catch (e) {
      alert(`Rollback error: ${e.message}`);
    }
  };

  // Helper utilities
  let autosaveTimer = null;
  function triggerAutosave() {
    clearTimeout(autosaveTimer);
    const indicator = document.getElementById('sb-autosave-indicator');
    if (indicator) indicator.textContent = '● Saving...';

    // 1. Immediately persist to client-side IndexedDB
    if (window.offlineStorage && state.siteDoc) {
      window.offlineStorage.saveDraftSiteDoc(state.storeId, state.siteDoc).catch(() => {});
    }

    autosaveTimer = setTimeout(async () => {
      // 2. If offline, queue mutation for background sync
      if (!navigator.onLine) {
        if (window.offlineStorage) {
          await window.offlineStorage.queueMutation({
            storeId: state.storeId,
            entity: 'site',
            action: 'update',
            baseVersion: state.draftVersion,
            payload: state.siteDoc
          });
        }
        if (indicator) indicator.textContent = '🟡 Saved locally (Offline)';
        return;
      }

      // 3. If online, perform network sync
      try {
        const res = await fetch(`/api/builder/project/${state.storeId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ siteDoc: state.siteDoc, baseVersion: state.draftVersion })
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409) {
          if (indicator) indicator.textContent = '🔴 Conflict — refresh required';
          showToast('This storefront changed elsewhere. Refresh before saving again.');
          return;
        }
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        if (Number.isFinite(Number(data.draftVersion))) {
          state.draftVersion = Number(data.draftVersion);
        }
        if (indicator) indicator.textContent = '● Saved';
      } catch (e) {
        console.warn('[Autosave] Network save failed, queuing offline mutation:', e.message);
        if (window.offlineStorage) {
          await window.offlineStorage.queueMutation({
            storeId: state.storeId,
            entity: 'site',
            action: 'update',
            baseVersion: state.draftVersion,
            payload: state.siteDoc
          });
        }
        if (indicator) indicator.textContent = '🟡 Saved locally (Offline)';
      }
    }, 800);
  }

  function refreshCanvasIframe() {
    const iframe = document.getElementById('sb-canvas-iframe');
    if (iframe) {
      iframe.src = `/api/builder/render/${state.storeId}?pageId=${encodeURIComponent(state.activePageSlug)}&t=${Date.now()}`;
    }
  }

  function showToast(msg) {
    if (typeof window.showSellerToast === 'function') {
      window.showSellerToast(msg);
    } else {
      console.log('[StoreBuilder Toast]:', msg);
    }
  }

  // Export to window
  window.StoreBuilderApp = {
    state,
    init: initStoreBuilder,
    refreshCanvas: refreshCanvasIframe,
    renderInspector: renderInspectorProps,
    renderOutline: renderOutlineList
  };

  // Auto-init on load if container exists
  document.addEventListener('DOMContentLoaded', () => {
    initStoreBuilder('artisancrafts');
  });

})();

