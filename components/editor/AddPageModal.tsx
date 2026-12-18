'use client';

import React, { useState } from 'react';
import { useEditorStore } from '@/stores/editor-store';
import { useBuilderStore } from '@/stores/builder-store';
import { ComponentNode } from '@/lib/schemas/blueprint';
import { generateUniqueId, cloneNodeWithUniqueIds } from '@/lib/schemas/id-generator';

interface PageTemplateOption {
  id: 'policy' | 'standard' | 'commerce' | 'contact' | 'blank';
  name: string;
  desc: string;
  icon: string;
}

const TEMPLATES: PageTemplateOption[] = [
  {
    id: 'policy',
    name: 'Policy & Legal Document',
    desc: 'Justified legal layout for Privacy Policy, Transit Insurance, or Terms of Service.',
    icon: 'gavel',
  },
  {
    id: 'standard',
    name: 'Story & Brand Showcase',
    desc: 'Hero banner, image-with-text artisan narrative, and testimonials block.',
    icon: 'history_edu',
  },
  {
    id: 'commerce',
    name: 'Curated Catalog / Collection',
    desc: 'Hero spotlight, live product showcase grid, and trust guarantee badges.',
    icon: 'storefront',
  },
  {
    id: 'contact',
    name: 'Concierge & Open Map Atelier',
    desc: 'Inquiry contact form and interactive OpenStreetMap location window.',
    icon: 'location_on',
  },
  {
    id: 'blank',
    name: 'Blank Canvas',
    desc: 'Clean page with header and footer, ready for custom sections and blocks.',
    icon: 'description',
  },
];

export const AddPageModal: React.FC = () => {
  const isSSR = typeof window === 'undefined';
  const editorStore = useEditorStore();
  const builderStore = useBuilderStore();
  const editorState = isSSR ? useEditorStore.getState() : editorStore;
  const builderState = isSSR ? useBuilderStore.getState() : builderStore;

  const { isAddPageModalOpen, closeAddPageModal } = editorState;
  const { blueprint, addPage } = builderState;

  const [name, setName] = useState('');
  const [path, setPath] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<PageTemplateOption['id']>('policy');

  if (!isAddPageModalOpen) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    const slug = val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    setPath(`/${slug}`);
    if (!title) {
      setTitle(`${val} | ${blueprint.store.name}`);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !path.trim()) {
      alert('Page Name and URL Path are required.');
      return;
    }

    const homePage = blueprint.pages.find((p) => p.path === '/' || p.id === 'page_home') || blueprint.pages[0];
    const headerNode = homePage?.sections.find((s) => s.type === 'header');
    const footerNode = homePage?.sections.find((s) => s.type === 'footer');

    let templateSections: ComponentNode[] = [];

    if (headerNode) {
      templateSections.push(cloneNodeWithUniqueIds(headerNode));
    }

    if (selectedTemplate === 'policy') {
      templateSections.push({
        id: generateUniqueId('sec_policy_hero'),
        type: 'hero',
        name: `${name} Banner`,
        props: {
          title: name,
          subtitle: `Official terms, sovereign guarantees, and user protocols of ${blueprint.store.name}.`,
          ctaText: 'Explore Collections',
          ctaLink: '/shop',
          badgeText: 'Verified Protocol',
        },
        styles: {
          padding: '60px 24px',
          textAlign: 'center',
        },
        children: [],
      });
      templateSections.push({
        id: generateUniqueId('sec_policy_text'),
        type: 'rich-text',
        name: `${name} Legal Body`,
        props: {
          title: 'Official Statement & Terms',
          content: `
            <div class="space-y-6 max-w-4xl mx-auto text-justify leading-relaxed text-slate-300">
              <p>Effective Date: ${new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              <h2 class="text-xl font-bold text-white border-b border-slate-800 pb-2">1. Overview and SellerHub Scope</h2>
              <p>At <strong>${blueprint.store.name}</strong>, we are devoted to absolute transparency, craft authenticity, and unconditional client trust. All handcraft transactions and dispatches are governed under sovereign fair-trade protocols.</p>
              <h2 class="text-xl font-bold text-white border-b border-slate-800 pb-2">2. Commitments &amp; Coverage</h2>
              <p>Every dispatch undergoes rigorous pre-shipment authentication by generational guilds. We ensure 100% transit security, authenticated origin, and full protection for all users.</p>
              <h2 class="text-xl font-bold text-white border-b border-slate-800 pb-2">3. User Contact &amp; Grievance Redressal</h2>
              <p>For questions or formal inquiries regarding this ${name}, our concierge team is reachable directly through our authenticated contact channels.</p>
            </div>
          `,
        },
        styles: {
          padding: '48px 24px',
        },
        children: [],
      });
    } else if (selectedTemplate === 'standard') {
      templateSections.push({
        id: generateUniqueId('sec_std_hero'),
        type: 'hero',
        name: `${name} Spotlight`,
        props: {
          title: name,
          subtitle: `Curated artisan showcase by ${blueprint.store.name}.`,
          ctaText: 'Discover Artifacts',
          ctaLink: '/shop',
        },
        styles: { padding: '80px 24px' },
        children: [],
      });
      templateSections.push({
        id: generateUniqueId('sec_std_body'),
        type: 'image-with-text',
        name: 'Artisan Story Feature',
        props: {
          title: 'Generational Craft Heritage',
          description: 'Centuries of dedication woven, carved, and cast by sovereign Indian masters.',
          ctaText: 'View Collections',
          ctaLink: '/shop',
          imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=800',
        },
        styles: { padding: '60px 24px' },
        children: [],
      });
    } else if (selectedTemplate === 'commerce') {
      templateSections.push({
        id: generateUniqueId('sec_comm_grid'),
        type: 'product-grid',
        name: 'Featured Creations',
        props: {
          title: name,
          subtitle: 'Handcrafted items available for sovereign acquisition.',
          limit: 8,
        },
        styles: { padding: '60px 24px' },
        children: [],
      });
    } else if (selectedTemplate === 'contact') {
      templateSections.push({
        id: generateUniqueId('sec_contact_form'),
        type: 'contact-form',
        name: 'Atelier Concierge',
        props: {
          title: 'Direct User Support',
          subtitle: 'Inquire regarding bespoke commissions, guild provenance, or custom dispatches.',
          recipientEmail: 'concierge@artisancrafts.in',
          showPhone: true,
          showMap: true,
          mapLocation: 'Varanasi, UP, 221001, India',
          mapLat: 25.3176,
          mapLng: 82.9739,
          mapZoom: 14,
        },
        styles: { padding: '60px 24px' },
        children: [],
      });
    } else {
      templateSections.push({
        id: generateUniqueId('sec_blank_container'),
        type: 'section-container',
        name: 'Page Content Area',
        props: {},
        styles: { padding: '60px 24px' },
        children: [],
      });
    }

    if (footerNode) {
      templateSections.push(cloneNodeWithUniqueIds(footerNode));
    }

    addPage({
      name: name.trim(),
      path: path.trim(),
      title: title.trim() || `${name.trim()} - ${blueprint.store.name}`,
      seo: {
        title: title.trim() || name.trim(),
        description: description.trim() || `${name.trim()} on ${blueprint.store.name}`,
      },
      sections: templateSections,
    });

    closeAddPageModal();
    setName('');
    setPath('');
    setTitle('');
    setDescription('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto overscroll-contain"
      onClick={closeAddPageModal}
    >
      <div
        className="relative w-full max-w-xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain my-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 sm:p-6 space-y-4 sm:space-y-6 text-slate-900 dark:text-slate-100 transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-400 text-xl">auto_awesome</span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Add Storefront Page</h2>
          </div>
          <button
            type="button"
            onClick={closeAddPageModal}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-lg"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Page Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Privacy Policy, Transit Insurance"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                URL Path *
              </label>
              <input
                type="text"
                required
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="e.g. /privacy, /transit-insurance"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Page Title (Browser Tab)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g. ${name || 'Privacy Policy'} - ${blueprint.store.name}`}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Select Starting Template Layout
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TEMPLATES.map((tmpl) => (
                <button
                  type="button"
                  key={tmpl.id}
                  onClick={() => setSelectedTemplate(tmpl.id)}
                  className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    selectedTemplate === tmpl.id
                      ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 hover:border-slate-400'
                  }`}
                >
                  <span className="material-symbols-outlined text-xl text-emerald-400 shrink-0 mt-0.5">{tmpl.icon}</span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{tmpl.name}</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{tmpl.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={closeAddPageModal}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 transition shadow-lg shadow-emerald-500/20 cursor-pointer"
            >
              + Create Page
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

