'use client';

import React from 'react';
import { X, Keyboard, Command } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'Ctrl + S / ⌘S', desc: 'Save Draft Blueprint' },
  { key: 'Ctrl + Z / ⌘Z', desc: 'Undo Previous Edit' },
  { key: 'Ctrl + Shift + Z / ⌘⇧Z', desc: 'Redo Changes' },
  { key: 'Delete / Backspace', desc: 'Delete Selected Component' },
  { key: 'Escape', desc: 'Deselect Component / Close Modals' },
  { key: '1 / 2 / 3', desc: 'Switch Viewport (Desktop / Tablet / Mobile)' },
  { key: '?', desc: 'Toggle this Shortcuts Guide' },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto overscroll-contain animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain my-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-6 relative text-slate-900 dark:text-slate-100 transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          aria-label="Close keyboard shortcuts modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Keyboard className="w-5 h-5" />
          </div>
          <div>
            <h2 id="shortcuts-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
              Studio Keyboard Shortcuts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Supercharge your visual building speed with instant hotkeys
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {SHORTCUTS.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition"
            >
              <span className="text-sm text-slate-700 dark:text-slate-300">{item.desc}</span>
              <kbd className="px-2.5 py-1 text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg shadow-xs">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-900/30 transition"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

