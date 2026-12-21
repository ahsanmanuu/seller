'use client';

import React, { useState, useRef, useEffect } from 'react';
import { fetchWithCsrf } from '@/lib/editor/builder-csrf';
import { StoreAssetType, StoreMediaItem } from '@/lib/storage/supabase-storage';

interface MediaUploadZoneProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  assetType?: StoreAssetType;
  storeId?: string;
  accept?: string;
  helperText?: string;
}

export const MediaUploadZone: React.FC<MediaUploadZoneProps> = ({
  label,
  value,
  onChange,
  assetType = 'media',
  storeId = 'artisancrafts',
  accept = 'image/*,video/mp4,video/webm',
  helperText,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showAssetLibrary, setShowAssetLibrary] = useState(false);
  const [libraryScope, setLibraryScope] = useState<'type' | 'all'>('all');
  const [libraryItems, setLibraryItems] = useState<StoreMediaItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isVideo = value?.match(/\.(mp4|webm|mov)(\?.*)?$/i) !== null;

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('storeId', storeId);
      formData.append('assetType', assetType);

      const res = await fetchWithCsrf('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Upload failed');
      }

      const uploadedUrl = json.data?.url || json.data?.publicUrl;
      if (uploadedUrl) {
        onChange(uploadedUrl);
        fetchLibrary();
        try {
          const ts = String(Date.now());
          localStorage.setItem('sovereign_media_sync', ts);
          localStorage.setItem('sovereign_media_sync_ts', ts);
          if ('BroadcastChannel' in window) {
            const ch = new BroadcastChannel('sovereign_builder_sync');
            ch.postMessage({ type: 'MEDIA_LIBRARY_UPDATED', storeId });
            ch.close();
          }
        } catch {}
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error uploading file');
    } finally {
      setIsUploading(false);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
    e.target.value = '';
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const fetchLibrary = async () => {
    setLoadingLibrary(true);
    try {
      const effectiveStoreId = storeId || 'artisancrafts';
      const scopeParam = libraryScope === 'all' ? '&scope=all' : '';
      const res = await fetch(`/api/store/${encodeURIComponent(effectiveStoreId)}/media?type=${encodeURIComponent(assetType)}${scopeParam}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setLibraryItems(json.data);
      }
    } catch {
      // Fallback silent
    } finally {
      setLoadingLibrary(false);
    }
  };

  useEffect(() => {
    if (showAssetLibrary) {
      fetchLibrary();
    }
  }, [showAssetLibrary, assetType, storeId, libraryScope]);

  // Real-time auto-sync: Refresh Builder Gallery silently when product/media uploads occur in other tabs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('sovereign_builder_sync');
      channel.onmessage = (event) => {
        if (event.data?.type === 'MEDIA_LIBRARY_UPDATED') {
          if (!event.data?.storeId || event.data.storeId === storeId) {
            fetchLibrary();
          }
        }
      };
    } catch {}

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'sovereign_media_sync_ts' || e.key === 'sovereign_media_sync') {
        fetchLibrary();
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorage);
    };
  }, [showAssetLibrary, assetType, storeId, libraryScope]);

  return (
    <div className="space-y-2 text-xs">
      <div className="flex items-center justify-between">
        <label className="font-semibold text-slate-700 dark:text-slate-300 block">{label}</label>
        <button
          type="button"
          onClick={() => setShowAssetLibrary(!showAssetLibrary)}
          className="text-[10px] text-emerald-400 hover:text-emerald-300 font-medium"
        >
          {showAssetLibrary ? 'Close Library ✕' : '📁 Store Library'}
        </button>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={onFileChange}
        className="hidden"
      />

      {/* Current Preview or Empty Dropzone */}
      {value ? (
        <div className="relative rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 p-2 overflow-hidden group transition-colors">
          <div className="w-full h-28 rounded bg-slate-100 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
            {isVideo ? (
              <video
                src={value}
                controls
                className="w-full h-full object-contain"
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={value}
                alt={label}
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/placeholder.svg';
                }}
              />
            )}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-600 dark:text-slate-400 truncate max-w-[170px]" title={value}>
              {value}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[10px] font-medium border border-slate-300 dark:border-slate-700 transition-colors"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => onChange('')}
                className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900 border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-[10px] transition-colors"
                title="Remove media"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className="border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500/70 rounded-lg p-4 text-center cursor-pointer transition-colors bg-slate-50 dark:bg-slate-900/40 hover:bg-slate-100 dark:hover:bg-slate-900/80"
        >
          <span className="text-xl mb-1 block">{isVideo ? '🎬' : '📤'}</span>
          <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            {isUploading ? 'Uploading to SellerHub Storage...' : `Click or drag to upload ${label.toLowerCase()}`}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            PNG, JPG, WEBP, SVG, MP4, WEBM (up to 50MB)
          </p>
        </div>
      )}

      {/* Manual URL input option */}
      <div className="flex items-center gap-1.5 mt-1">
        <span className="text-[10px] text-slate-500 shrink-0">Or URL:</span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://..."
          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 focus:border-emerald-500 rounded px-2 py-1 text-slate-800 dark:text-slate-200 font-mono text-[10px] outline-none"
        />
      </div>

      {helperText && <p className="text-[10px] text-slate-500">{helperText}</p>}
      {errorMessage && (
        <p className="text-[10px] text-rose-400 font-semibold bg-rose-950/40 p-1.5 rounded border border-rose-900">
          ⚠️ {errorMessage}
        </p>
      )}

      {/* Asset Library Modal / Dropdown */}
      {showAssetLibrary && (
        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 mt-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider truncate">
              Previously Uploaded {libraryScope === 'all' ? 'MEDIA' : assetType.toUpperCase()} ({libraryItems.length})
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setLibraryScope(libraryScope === 'all' ? 'type' : 'all')}
                className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500 cursor-pointer"
              >
                {libraryScope === 'all' ? 'All Media' : assetType}
              </button>
              <button
                type="button"
                onClick={fetchLibrary}
                className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                🔄 Refresh
              </button>
            </div>
          </div>

          {loadingLibrary ? (
            <div className="py-4 text-center text-slate-500 text-[10px]">Loading assets...</div>
          ) : libraryItems.length === 0 ? (
            <div className="py-3 text-center text-slate-500 text-[10px]">
              No {assetType} found in storage. Upload one above!
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto">
              {libraryItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    onChange(item.url);
                    setShowAssetLibrary(false);
                  }}
                  className={`cursor-pointer rounded border p-1 text-center transition-all hover:border-emerald-500 ${
                    value === item.url ? 'border-emerald-500 ring-1 ring-emerald-500' : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="w-full h-12 bg-slate-100 dark:bg-slate-900 rounded overflow-hidden flex items-center justify-center">
                    {item.isVideo ? (
                      <span className="text-sm">🎬</span>
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.url}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const imgEl = e.currentTarget as HTMLImageElement;
                          if (item.fallbackUrl && imgEl.dataset.fallbackTried !== '1') {
                            imgEl.dataset.fallbackTried = '1';
                            imgEl.src = item.fallbackUrl;
                          } else {
                            imgEl.src = '/placeholder.svg';
                          }
                        }}
                      />
                    )}
                  </div>
                  <p className="text-[8px] text-slate-600 dark:text-slate-400 truncate mt-0.5">{item.name}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

