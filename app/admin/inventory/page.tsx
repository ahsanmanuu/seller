'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatPrice } from '@/components/registry/helpers';
import { MARKETPLACE_CATEGORY_GROUPS, ALL_MARKETPLACE_CATEGORIES } from '@/lib/data/categories';

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  comparePrice?: number | null;
  currency: string;
  images: string | string[];
  category: string;
  tags: string | string[];
  featured: boolean;
  active: boolean;
  brand?: string;
  manufacturer?: string;
  packer?: string;
  importer?: string;
  material?: string;
  dimensions?: string;
  weight?: string;
  origin?: string;
  warranty?: string;
  warrantyDetails?: string;
  returnPolicy?: string;
  dispatchTime?: string;
  careInstructions?: string;
  supportPhone?: string;
  supportEmail?: string;
  supportWhatsapp?: string;
  supportHours?: string;
  specifications?: Record<string, any>;
  inventory?: {
    id: string;
    sku: string;
    stockQuantity: number;
    stockStatus: string;
    lowStockThreshold: number;
  } | null;
}

export default function AdminInventoryPage() {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState('149900');
  const [formComparePrice, setFormComparePrice] = useState('199900');
  const [formCurrency, setFormCurrency] = useState('INR');
  const [formCategory, setFormCategory] = useState('Handicrafts & Decor');
  const [formTags, setFormTags] = useState('brass, temple, artisan');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formImages, setFormImages] = useState<string[]>([]);
  const [formCategoryOpen, setFormCategoryOpen] = useState(false);
  const [formCategoryQuery, setFormCategoryQuery] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formStockQuantity, setFormStockQuantity] = useState('15');
  const [formLowStockThreshold, setFormLowStockThreshold] = useState('5');
  const [formStockStatus, setFormStockStatus] = useState('in_stock');
  const [formFeatured, setFormFeatured] = useState(false);
  const [formActive, setFormActive] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [modalDetailTab, setModalDetailTab] = useState<'specs' | 'manufacturing' | 'warranty' | 'contact'>('specs');
  const [formBrand, setFormBrand] = useState('');
  const [formManufacturer, setFormManufacturer] = useState('');
  const [formPacker, setFormPacker] = useState('');
  const [formImporter, setFormImporter] = useState('');
  const [formMaterial, setFormMaterial] = useState('');
  const [formDimensions, setFormDimensions] = useState('');
  const [formWeight, setFormWeight] = useState('');
  const [formOrigin, setFormOrigin] = useState('');
  const [formWarranty, setFormWarranty] = useState('');
  const [formWarrantyDetails, setFormWarrantyDetails] = useState('');
  const [formReturnPolicy, setFormReturnPolicy] = useState('');
  const [formDispatchTime, setFormDispatchTime] = useState('');
  const [formCareInstructions, setFormCareInstructions] = useState('');
  const [formSupportPhone, setFormSupportPhone] = useState('');
  const [formSupportEmail, setFormSupportEmail] = useState('');
  const [formSupportWhatsapp, setFormSupportWhatsapp] = useState('');
  const [formSupportHours, setFormSupportHours] = useState('');
  const [formSpecRows, setFormSpecRows] = useState<Array<{ key: string; value: string }>>([{ key: '', value: '' }]);

  const resolveActiveStoreId = () => {
    if (typeof window === 'undefined') return 'dtech-cart';
    try {
      const raw = localStorage.getItem('sellerhub_current_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        return parsed.slug || parsed.id || 'dtech-cart';
      }
    } catch {}
    return 'dtech-cart';
  };

  const handleInventoryFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImage(true);
    try {
      const storeId = resolveActiveStoreId();
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('files', f));
      fd.append('storeId', storeId);
      fd.append('assetType', 'products');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const json = await res.json();
      const urls: string[] = Array.isArray(json?.urls) && json.urls.length > 0
        ? json.urls
        : [json?.data?.publicUrl || json?.data?.url].filter(Boolean);
      if (json?.success && urls.length > 0) {
        setFormImages((prev) => {
          const next = [...prev];
          urls.forEach((u) => {
            if (!next.includes(u)) next.push(u);
          });
          return next;
        });
        setFormImageUrl((prev) => prev || urls[0]);
        try {
          localStorage.setItem('sovereign_media_sync_ts', String(Date.now()));
          if ('BroadcastChannel' in window) {
            const ch = new BroadcastChannel('sovereign_builder_sync');
            ch.postMessage({ type: 'MEDIA_LIBRARY_UPDATED', url: urls[0] });
            ch.close();
          }
        } catch {}
      } else {
        alert(json?.error || 'Failed to upload product image(s)');
      }
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`);
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  // Preset image gallery for quick selection
  const presetImages = [
    { label: 'Brass Mayur Urli', url: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=600' },
    { label: 'Banarasi Katan Silk', url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=600' },
    { label: 'Kundan Polki Choker', url: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=600' },
    { label: 'Sheesham Jharokha', url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=600' },
    { label: 'Terracotta Temple Planter', url: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=600' },
  ];

  // Fetch products from API (tenant-aware via ?store= query param if present)
  const getActiveStoreId = () => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('store') || new URLSearchParams(window.location.search).get('storeId') || '';
  };

  const fetchProducts = async () => {
    try {
      const storeParam = getActiveStoreId();
      const apiUrl = storeParam ? `/api/data/products?storeId=${encodeURIComponent(storeParam)}` : '/api/data/products';
      const res = await fetch(apiUrl, { cache: 'no-store' });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setProducts(data.data);
      }
    } catch (err) {
      console.warn('Failed to fetch products:', err);
    } finally {
      setLoading(false);
    }
  };

  const emitCatalogSync = (action: string = 'updated') => {
    try {
      localStorage.setItem('sovereign_catalog_sync_ts', String(Date.now()));
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel('sovereign_builder_sync');
        ch.postMessage({ type: 'CATALOG_PRODUCTS_UPDATED', action, timestamp: Date.now() });
        ch.close();
      }
    } catch {}
  };

  useEffect(() => {
    fetchProducts();

    let channel: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel('sovereign_builder_sync');
        channel.onmessage = (event) => {
          const msgType = event?.data?.type;
          if (msgType === 'CATALOG_PRODUCTS_UPDATED' || msgType === 'MEDIA_LIBRARY_UPDATED') {
            fetchProducts();
          }
        };
      }
    } catch {}

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === 'sovereign_catalog_sync_ts' || ev.key === 'sovereign_media_sync_ts') {
        fetchProducts();
      }
    };
    const handleFocus = () => fetchProducts();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchProducts();
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = setInterval(fetchProducts, 10000);

    return () => {
      try {
        channel?.close();
      } catch {}
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(interval);
    };
  }, []);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setFormName('');
    setFormSlug('');
    setFormDescription('');
    setFormPrice('149900');
    setFormComparePrice('199900');
    setFormCurrency('INR');
    setFormCategory('Handicrafts & Decor');
    setFormCategoryOpen(false);
    setFormCategoryQuery('');
    setFormTags('brass, temple, artisan');
    setFormImageUrl(presetImages[0].url);
    setFormImages([presetImages[0].url]);
    setFormSku(`BRS-${Math.floor(100 + Math.random() * 900)}`);
    setFormStockQuantity('15');
    setFormLowStockThreshold('5');
    setFormStockStatus('in_stock');
    setFormFeatured(false);
    setFormActive(true);
    setModalDetailTab('specs');
    setFormBrand('');
    setFormManufacturer('');
    setFormPacker('');
    setFormImporter('');
    setFormMaterial('');
    setFormDimensions('');
    setFormWeight('');
    setFormOrigin('');
    setFormWarranty('');
    setFormWarrantyDetails('');
    setFormReturnPolicy('');
    setFormDispatchTime('');
    setFormCareInstructions('');
    setFormSupportPhone('');
    setFormSupportEmail('');
    setFormSupportWhatsapp('');
    setFormSupportHours('');
    setFormSpecRows([{ key: 'Material', value: '' }]);
    setIsModalOpen(true);
  };

  const openEditModal = (product: ProductItem) => {
    setModalMode('edit');
    setEditingId(product.id);
    setFormName(product.name);
    setFormSlug(product.slug);
    setFormDescription(product.description || '');
    setFormPrice(String(product.price));
    setFormComparePrice(product.comparePrice ? String(product.comparePrice) : '');
    setFormCurrency(product.currency || 'INR');
    setFormCategory(product.category);

    let tagsStr = '';
    if (typeof product.tags === 'string') {
      try {
        const parsed = JSON.parse(product.tags);
        tagsStr = Array.isArray(parsed) ? parsed.join(', ') : product.tags;
      } catch {
        tagsStr = product.tags;
      }
    } else if (Array.isArray(product.tags)) {
      tagsStr = product.tags.join(', ');
    }
    setFormTags(tagsStr);

    let parsedImages: string[] = [];
    if (typeof product.images === 'string') {
      try {
        const parsed = JSON.parse(product.images);
        parsedImages = Array.isArray(parsed) ? parsed.filter(Boolean) : (product.images ? [product.images] : []);
      } catch {
        parsedImages = product.images ? [product.images] : [];
      }
    } else if (Array.isArray(product.images)) {
      parsedImages = product.images.filter(Boolean);
    }
    setFormImages(parsedImages);
    setFormImageUrl(parsedImages[0] || '');
    setFormCategoryOpen(false);
    setFormCategoryQuery('');

    setFormSku(product.inventory?.sku || `SKU-${product.id}`);
    setFormStockQuantity(String(product.inventory?.stockQuantity ?? 10));
    setFormLowStockThreshold(String(product.inventory?.lowStockThreshold ?? 5));
    setFormStockStatus(product.inventory?.stockStatus || 'in_stock');
    setFormFeatured(product.featured);
    setFormActive(product.active);
    setModalDetailTab('specs');
    setFormBrand(product.brand || '');
    setFormManufacturer(product.manufacturer || '');
    setFormPacker(product.packer || '');
    setFormImporter(product.importer || '');
    setFormMaterial(product.material || '');
    setFormDimensions(product.dimensions || '');
    setFormWeight(product.weight || '');
    setFormOrigin(product.origin || '');
    setFormWarranty(product.warranty || '');
    setFormWarrantyDetails(product.warrantyDetails || '');
    setFormReturnPolicy(product.returnPolicy || '');
    setFormDispatchTime(product.dispatchTime || '');
    setFormCareInstructions(product.careInstructions || '');
    setFormSupportPhone(product.supportPhone || '');
    setFormSupportEmail(product.supportEmail || '');
    setFormSupportWhatsapp(product.supportWhatsapp || '');
    setFormSupportHours(product.supportHours || '');
    const specEntries = product.specifications && typeof product.specifications === 'object'
      ? Object.entries(product.specifications).map(([k, v]) => ({ key: String(k), value: String(v ?? '') }))
      : [];
    setFormSpecRows(specEntries.length > 0 ? specEntries : [{ key: '', value: '' }]);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const tagArray = formTags.split(',').map((t) => t.trim()).filter(Boolean);
    const mergedImgs = [...formImages];
    if (formImageUrl && !mergedImgs.includes(formImageUrl)) {
      mergedImgs.unshift(formImageUrl);
    }
    const imageArray = formImageUrl && mergedImgs.includes(formImageUrl)
      ? [formImageUrl, ...mergedImgs.filter((u) => u !== formImageUrl)]
      : mergedImgs;

    const specObject: Record<string, string> = {};
    formSpecRows.forEach((row) => {
      const k = row.key.trim();
      const v = row.value.trim();
      if (k && v) specObject[k] = v;
    });

    const payload = {
      id: editingId || undefined,
      name: formName,
      slug: formSlug || formName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: formDescription,
      price: parseInt(formPrice, 10) || 0,
      comparePrice: formComparePrice ? parseInt(formComparePrice, 10) : null,
      currency: formCurrency,
      category: formCategory,
      tags: JSON.stringify(tagArray),
      images: JSON.stringify(imageArray),
      featured: formFeatured,
      active: formActive,
      sku: formSku,
      stockQuantity: parseInt(formStockQuantity, 10) || 0,
      lowStockThreshold: parseInt(formLowStockThreshold, 10) || 5,
      stockStatus: formStockStatus,
      brand: formBrand.trim() || undefined,
      manufacturer: formManufacturer.trim() || undefined,
      packer: formPacker.trim() || undefined,
      importer: formImporter.trim() || undefined,
      material: formMaterial.trim() || undefined,
      dimensions: formDimensions.trim() || undefined,
      weight: formWeight.trim() || undefined,
      origin: formOrigin.trim() || undefined,
      warranty: formWarranty.trim() || undefined,
      warrantyDetails: formWarrantyDetails.trim() || undefined,
      returnPolicy: formReturnPolicy.trim() || undefined,
      dispatchTime: formDispatchTime.trim() || undefined,
      careInstructions: formCareInstructions.trim() || undefined,
      supportPhone: formSupportPhone.trim() || undefined,
      supportEmail: formSupportEmail.trim() || undefined,
      supportWhatsapp: formSupportWhatsapp.trim() || undefined,
      supportHours: formSupportHours.trim() || undefined,
      specifications: specObject,
    };

    try {
      const storeParam = getActiveStoreId();
      const url = storeParam ? `/api/data/products?storeId=${encodeURIComponent(storeParam)}` : '/api/data/products';
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, ...(storeParam ? { storeId: storeParam } : {}) }),
      });
      const data = await res.json();
      if (data.success) {
        setIsModalOpen(false);
        await fetchProducts();
        emitCatalogSync(modalMode === 'create' ? 'created' : 'updated');
      } else {
        alert(data.error || 'Failed to save product');
      }
    } catch (err: any) {
      alert(`Error saving product: ${err.message}`);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      const res = await fetch(`/api/data/products?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        emitCatalogSync('deleted');
      } else {
        alert(data.error || 'Failed to delete product');
      }
    } catch (err: any) {
      alert(`Error deleting product: ${err.message}`);
    }
  };

  const toggleFeatured = async (product: ProductItem) => {
    const nextFeatured = !product.featured;
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, featured: nextFeatured } : p))
    );
    await fetch('/api/data/products', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: product.id, featured: nextFeatured }),
    });
    emitCatalogSync('featured');
  };

  const toggleStockStatus = async (product: ProductItem) => {
    const currentStatus = product.inventory?.stockStatus || 'in_stock';
    const nextStatus = currentStatus === 'out_of_stock' ? 'in_stock' : 'out_of_stock';

    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? {
              ...p,
              inventory: p.inventory ? { ...p.inventory, stockStatus: nextStatus } : null,
            }
          : p
      )
    );

    await fetch('/api/data/products', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: product.id, stockStatus: nextStatus }),
    });
    emitCatalogSync('stock_status');
  };

  // Filtered products
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !searchQuery ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.inventory?.sku && p.inventory.sku.toLowerCase().includes(searchQuery.toLowerCase())) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      categoryFilter === 'All' || p.category.toLowerCase() === categoryFilter.toLowerCase();

    const currentStatus = p.inventory?.stockStatus || 'in_stock';
    const matchesStatus =
      statusFilter === 'All' || currentStatus.toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesCategory && matchesStatus;
  });

  const categories = Array.from(new Set(products.map((p) => p.category))).filter(Boolean);

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 p-6 md:p-8">
      <style jsx>{`
        /* Admin Inventory Page - Grid/Flex Child Overflow Protection */
        .min-h-screen {
          min-width: 0 !important;
        }
        .max-w-7xl {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .space-y-6 > * {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .flex, .grid {
          min-width: 0 !important;
        }
        .flex > *, .grid > * {
          min-width: 0 !important;
          max-width: 100% !important;
          flex-shrink: 1 !important;
        }
        section, div, p, span, h1, h2, h3, label, input, button, td, th {
          overflow-wrap: anywhere !important;
          word-break: break-word !important;
          max-width: 100% !important;
        }
        .space-y-4 > *, .space-y-6 > * {
          min-width: 0 !important;
        }
        .grid.grid-cols-2, .grid.grid-cols-4 {
          min-width: 0 !important;
        }
        @media (max-width: 1023px) {
          .flex.flex-wrap, .grid {
            gap: 1rem !important;
          }
          .grid.grid-cols-2, .grid.grid-cols-4 {
            gap: 1rem !important;
          }
        }
        @media (max-width: 767px) {
          .flex.flex-wrap, .grid {
            gap: 0.75rem !important;
          }
          .grid.grid-cols-2, .grid.grid-cols-4 {
            gap: 0.75rem !important;
          }
          .p-4, .p-6 {
            padding: 1rem !important;
          }
        }
      `}</style>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <Link href="/" className="hover:text-white">Home</Link>
              <span>/</span>
              <span className="text-emerald-400">Admin</span>
              <span>/</span>
              <span>Inventory & Catalog</span>
            </div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <span>📦</span> Inventory & Catalog Manager
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Live commerce repository. Changes made here dynamically populate connected storefront components.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/builder"
              className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-semibold transition"
            >
              ← Back to Studio Builder
            </Link>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
            >
              <span>➕</span> Add Product
            </button>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[11px] text-slate-400 uppercase font-semibold">Total Catalog SKUs</div>
            <div className="text-2xl font-bold text-white mt-1">{products.length}</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[11px] text-slate-400 uppercase font-semibold">In Stock Items</div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">
              {products.filter((p) => (p.inventory?.stockStatus || 'in_stock') === 'in_stock').length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[11px] text-slate-400 uppercase font-semibold">Low Stock Warnings</div>
            <div className="text-2xl font-bold text-amber-400 mt-1">
              {products.filter((p) => p.inventory?.stockStatus === 'low_stock').length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[11px] text-slate-400 uppercase font-semibold">Sold Out SKUs</div>
            <div className="text-2xl font-bold text-rose-400 mt-1">
              {products.filter((p) => p.inventory?.stockStatus === 'out_of_stock').length}
            </div>
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex-1 w-full md:w-auto relative">
            <span className="absolute left-3 top-2.5 text-slate-500 text-xs">🔍</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product name, SKU, or category..."
              className="w-full pl-8 pr-4 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-emerald-500 transition"
            />
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="All">All Stock Statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>
        </div>

        {/* Table View */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 overflow-x-auto shadow-xl">
          {loading ? (
            <div className="p-12 text-center text-slate-400">Loading catalog inventory...</div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-16 text-center text-slate-400">
              <span className="text-3xl block mb-2">🔍</span>
              <p className="font-semibold text-slate-300">No products found</p>
              <p className="text-xs text-slate-500 mt-1">Try another filter or click Add Product to create one.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-[10px] text-slate-400 uppercase font-semibold border-b border-slate-800">
                <tr>
                  <th className="p-3.5">Item & SKU</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Price</th>
                  <th className="p-3.5">Stock Qty</th>
                  <th className="p-3.5">Stock Status</th>
                  <th className="p-3.5 text-center">Featured</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300">
                {filteredProducts.map((p) => {
                  let img = '';
                  if (typeof p.images === 'string') {
                    try {
                      const parsed = JSON.parse(p.images);
                      img = Array.isArray(parsed) ? parsed[0] : p.images;
                    } catch {
                      img = p.images;
                    }
                  } else if (Array.isArray(p.images)) {
                    img = p.images[0] || '';
                  }

                  const currentStatus = p.inventory?.stockStatus || 'in_stock';
                  const isOut = currentStatus === 'out_of_stock';
                  const isLow = currentStatus === 'low_stock';

                  return (
                    <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-950 border border-slate-800 shrink-0">
                            {img ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img src={img} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-600 text-[10px]">No img</div>
                            )}
                          </div>
                          <div className="truncate max-w-xs">
                            <span className="font-semibold text-slate-100 block truncate">{p.name}</span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-[10px] text-slate-400">{p.inventory?.sku || p.id}</span>
                              {(!p.manufacturer && !p.brand || !p.warranty || !p.supportPhone && !p.supportWhatsapp) && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(p)}
                                  title="Some product tabs (Manufacturing, Warranty, or Call & Chat) lack info — click to edit"
                                  className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[9px] font-mono font-semibold hover:bg-amber-500/25"
                                >
                                  Incomplete Tabs
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                          {p.category}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono">
                        <span className="font-bold text-emerald-400">{formatPrice(p.price, p.currency)}</span>
                        {p.comparePrice && p.comparePrice > p.price && (
                          <span className="text-[10px] text-slate-400 line-through block">
                            {formatPrice(p.comparePrice, p.currency)}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 font-mono font-semibold">
                        {p.inventory?.stockQuantity ?? 10} units
                      </td>
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={() => toggleStockStatus(p)}
                          title="Click to toggle In Stock / Out of Stock"
                          className={`px-2 py-0.5 rounded font-bold uppercase tracking-wider text-[10px] border transition ${
                            isOut
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/30 hover:bg-rose-500/30'
                              : isLow
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/30'
                          }`}
                        >
                          {currentStatus.replace('_', ' ')}
                        </button>
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => toggleFeatured(p)}
                          className={`text-sm transition ${p.featured ? 'text-amber-400' : 'text-slate-600 hover:text-slate-400'}`}
                          title={p.featured ? 'Featured in store' : 'Click to feature'}
                        >
                          {p.featured ? '⭐' : '☆'}
                        </button>
                      </td>
                      <td className="p-3.5 text-right space-x-2">
                        <button
                          onClick={() => openEditModal(p)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-[11px] transition"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(p.id, p.name)}
                          className="px-2.5 py-1 rounded bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/40 font-semibold text-[11px] transition"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-2xl bg-[#0F172A] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>{modalMode === 'create' ? '➕ Add New Product' : '✏️ Edit Product'}</span>
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white text-lg leading-none"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Product Name & Slug */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Hand-Cast Brass Mayur Diya"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">URL Slug</label>
                  <input
                    type="text"
                    value={formSlug}
                    onChange={(e) => setFormSlug(e.target.value)}
                    placeholder="auto-generated-if-empty"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-slate-400 mb-1 font-semibold">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Artisan provenance, material specifications, and cultural backstory..."
                  className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500"
                />
              </div>

              {/* Price, Compare Price, Currency */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Price (Paise/Cents) *</label>
                  <input
                    type="number"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    placeholder="149900"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500 font-mono"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Displays as: {formatPrice(parseInt(formPrice, 10) || 0, formCurrency)}
                  </span>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Compare MRP</label>
                  <input
                    type="number"
                    value={formComparePrice}
                    onChange={(e) => setFormComparePrice(e.target.value)}
                    placeholder="199900"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Currency</label>
                  <select
                    value={formCurrency}
                    onChange={(e) => setFormCurrency(e.target.value)}
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500 font-mono"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="AED">AED</option>
                  </select>
                </div>
              </div>

              {/* Category & Tags */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="relative">
                  <label className="block text-slate-400 mb-1 font-semibold">Category (Marketplace &amp; D2C)</label>
                  <button
                    type="button"
                    onClick={() => setFormCategoryOpen((prev) => !prev)}
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white text-left flex items-center justify-between gap-2 outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <span className="truncate">{formCategory || 'Select Category'}</span>
                    <span className="text-slate-400 text-[10px]">{formCategoryOpen ? '▲' : '▼'}</span>
                  </button>
                  {formCategoryOpen && (
                    <div className="absolute left-0 right-0 z-30 mt-1 rounded-xl bg-slate-950 border border-slate-700 shadow-2xl overflow-hidden">
                      <div className="p-2 border-b border-slate-800">
                        <input
                          type="text"
                          value={formCategoryQuery}
                          onChange={(e) => setFormCategoryQuery(e.target.value)}
                          placeholder="Search category..."
                          autoFocus
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="max-h-44 overflow-y-auto p-1 space-y-1">
                        {!ALL_MARKETPLACE_CATEGORIES.includes(formCategory) && formCategory && (
                          <button
                            type="button"
                            onClick={() => {
                              setFormCategory(formCategory);
                              setFormCategoryOpen(false);
                              setFormCategoryQuery('');
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-md text-xs text-emerald-300 bg-emerald-500/10 hover:bg-slate-800"
                          >
                            {formCategory}
                          </button>
                        )}
                        {MARKETPLACE_CATEGORY_GROUPS.map((grp) => {
                          const q = formCategoryQuery.trim().toLowerCase();
                          const filtered = grp.categories.filter((c) => !q || c.toLowerCase().includes(q) || grp.label.toLowerCase().includes(q));
                          if (filtered.length === 0) return null;
                          return (
                            <div key={grp.label} className="pt-1">
                              <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                {grp.label}
                              </div>
                              {filtered.map((cat) => (
                                <button
                                  type="button"
                                  key={cat}
                                  onClick={() => {
                                    setFormCategory(cat);
                                    setFormCategoryOpen(false);
                                    setFormCategoryQuery('');
                                  }}
                                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition ${
                                    formCategory === cat
                                      ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                                      : 'text-slate-200 hover:bg-slate-800'
                                  }`}
                                >
                                  {cat}
                                </button>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    placeholder="e.g. brass, gift, pooja"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* SKU, Stock Quantity, Stock Status */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">SKU Identifier</label>
                  <input
                    type="text"
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    placeholder="BRS-101"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Stock Quantity</label>
                  <input
                    type="number"
                    value={formStockQuantity}
                    onChange={(e) => {
                      setFormStockQuantity(e.target.value);
                      const qty = parseInt(e.target.value, 10);
                      if (qty <= 0) setFormStockStatus('out_of_stock');
                      else if (qty <= parseInt(formLowStockThreshold, 10)) setFormStockStatus('low_stock');
                      else setFormStockStatus('in_stock');
                    }}
                    placeholder="15"
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Stock Status</label>
                  <select
                    value={formStockStatus}
                    onChange={(e) => setFormStockStatus(e.target.value)}
                    className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500"
                  >
                    <option value="in_stock">In Stock</option>
                    <option value="low_stock">Low Stock</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>
                </div>
              </div>

              {/* Image URL, Bulk Supabase Upload & Preset Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-slate-400 font-semibold">Product Images (Bulk Upload to Supabase Storage or URLs)</label>
                  <label className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold cursor-pointer transition">
                    {uploadingImage ? 'Uploading to Supabase...' : '📤 Bulk Upload Images'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleInventoryFileUpload}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={formImageUrl}
                  onChange={(e) => {
                    const nextUrl = e.target.value;
                    setFormImageUrl(nextUrl);
                    if (nextUrl.trim() && !formImages.includes(nextUrl.trim())) {
                      setFormImages((prev) => [nextUrl.trim(), ...prev.filter((u) => u !== nextUrl.trim())]);
                    }
                  }}
                  placeholder="https://... or /uploads/..."
                  className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white outline-none focus:border-emerald-500 font-mono"
                />
                {formImages.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto py-1.5">
                    {formImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className={`relative shrink-0 w-14 h-14 rounded-lg overflow-hidden border ${
                          (idx === 0 || formImageUrl === imgUrl) ? 'border-emerald-500' : 'border-slate-700'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Product ${idx + 1}`}
                          onClick={() => {
                            setFormImageUrl(imgUrl);
                            setFormImages((prev) => [imgUrl, ...prev.filter((u) => u !== imgUrl)]);
                          }}
                          className="w-full h-full object-cover cursor-pointer"
                          title="Click to set as primary image"
                        />
                        {idx === 0 && (
                          <span className="absolute left-0.5 bottom-0.5 px-1 rounded bg-emerald-600/90 text-[8px] font-bold text-white">
                            MAIN
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setFormImages((prev) => {
                              const next = prev.filter((_, i) => i !== idx);
                              if (formImageUrl === imgUrl) {
                                setFormImageUrl(next[0] || '');
                              }
                              return next;
                            });
                          }}
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white text-[9px] flex items-center justify-center hover:bg-rose-600"
                          title="Remove image"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2 mt-2 overflow-x-auto pb-1">
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">Presets:</span>
                  {presetImages.map((p) => (
                    <button
                      type="button"
                      key={p.label}
                      onClick={() => {
                        setFormImageUrl(p.url);
                        setFormImages((prev) => (prev.includes(p.url) ? prev : [...prev, p.url]));
                      }}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] whitespace-nowrap transition"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Product Detail Tabs Editor: Specifications, Manufacturing, Warranty, Call & Chat */}
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
                <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-800 pb-2 text-[11px]">
                  {[
                    { id: 'specs' as const, label: 'Specifications', missing: formSpecRows.filter((r) => r.key.trim() && r.value.trim()).length === 0 },
                    { id: 'manufacturing' as const, label: 'Manufacturing Info', missing: !formManufacturer.trim() && !formBrand.trim() && !formOrigin.trim() },
                    { id: 'warranty' as const, label: 'Warranty', missing: !formWarranty.trim() && !formReturnPolicy.trim() },
                    { id: 'contact' as const, label: 'Call & Chat', missing: !formSupportPhone.trim() && !formSupportWhatsapp.trim() && !formSupportEmail.trim() },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setModalDetailTab(t.id)}
                      className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap transition ${
                        modalDetailTab === t.id
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                      }`}
                    >
                      {t.label}
                      {t.missing && <span className="ml-1 text-amber-400">• Missing</span>}
                    </button>
                  ))}
                </div>

                {modalDetailTab === 'specs' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Key-Value Specifications (Shown compactly on storefront)</span>
                      <button
                        type="button"
                        onClick={() => setFormSpecRows((prev) => [...prev, { key: '', value: '' }])}
                        className="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300 text-[10px] font-bold hover:bg-emerald-500/25"
                      >
                        + Add Row
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {formSpecRows.map((row, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={row.key}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormSpecRows((prev) => prev.map((r, i) => (i === idx ? { ...r, key: val } : r)));
                            }}
                            placeholder="Spec Key (e.g. Display)"
                            className="w-2/5 p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500"
                          />
                          <input
                            type="text"
                            value={row.value}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormSpecRows((prev) => prev.map((r, i) => (i === idx ? { ...r, value: val } : r)));
                            }}
                            placeholder="Spec Value"
                            className="flex-1 p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={() => setFormSpecRows((prev) => prev.filter((_, i) => i !== idx))}
                            className="px-2 py-1.5 rounded-lg bg-rose-950/50 text-rose-300 hover:bg-rose-900/60 text-[10px]"
                            title="Remove specification row"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {modalDetailTab === 'manufacturing' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Brand</label>
                      <input type="text" value={formBrand} onChange={(e) => setFormBrand(e.target.value)} placeholder="Brand name" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Manufacturer</label>
                      <input type="text" value={formManufacturer} onChange={(e) => setFormManufacturer(e.target.value)} placeholder="Manufacturer name & address" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Country of Origin</label>
                      <input type="text" value={formOrigin} onChange={(e) => setFormOrigin(e.target.value)} placeholder="e.g. India" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Primary Material</label>
                      <input type="text" value={formMaterial} onChange={(e) => setFormMaterial(e.target.value)} placeholder="Material composition" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Packer</label>
                      <input type="text" value={formPacker} onChange={(e) => setFormPacker(e.target.value)} placeholder="Packer info" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Importer</label>
                      <input type="text" value={formImporter} onChange={(e) => setFormImporter(e.target.value)} placeholder="Importer info" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Dimensions</label>
                      <input type="text" value={formDimensions} onChange={(e) => setFormDimensions(e.target.value)} placeholder="L x W x H" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Net Weight</label>
                      <input type="text" value={formWeight} onChange={(e) => setFormWeight(e.target.value)} placeholder="e.g. 450 g" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Care Instructions</label>
                      <input type="text" value={formCareInstructions} onChange={(e) => setFormCareInstructions(e.target.value)} placeholder="Cleaning & maintenance tips" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                  </div>
                )}

                {modalDetailTab === 'warranty' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Warranty Summary</label>
                      <input type="text" value={formWarranty} onChange={(e) => setFormWarranty(e.target.value)} placeholder="e.g. 1 Year Manufacturer Warranty" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Return Policy</label>
                      <input type="text" value={formReturnPolicy} onChange={(e) => setFormReturnPolicy(e.target.value)} placeholder="e.g. 7-Day Free Replacement" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Dispatch Timeline</label>
                      <input type="text" value={formDispatchTime} onChange={(e) => setFormDispatchTime(e.target.value)} placeholder="e.g. Dispatches in 24-48 hrs" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Warranty Coverage Details</label>
                      <input type="text" value={formWarrantyDetails} onChange={(e) => setFormWarrantyDetails(e.target.value)} placeholder="What is covered / claim notes" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                  </div>
                )}

                {modalDetailTab === 'contact' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Support Phone (Call)</label>
                      <input type="text" value={formSupportPhone} onChange={(e) => setFormSupportPhone(e.target.value)} placeholder="+91 98765 43210" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs font-mono outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">WhatsApp Chat Number</label>
                      <input type="text" value={formSupportWhatsapp} onChange={(e) => setFormSupportWhatsapp(e.target.value)} placeholder="+91 98765 43210" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs font-mono outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Support Email</label>
                      <input type="email" value={formSupportEmail} onChange={(e) => setFormSupportEmail(e.target.value)} placeholder="support@store.com" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 font-semibold mb-1">Support Hours</label>
                      <input type="text" value={formSupportHours} onChange={(e) => setFormSupportHours(e.target.value)} placeholder="Mon–Sat, 10 AM – 7 PM" className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs outline-none focus:border-emerald-500" />
                    </div>
                  </div>
                )}
              </div>

              {/* Toggles */}
              <div className="flex items-center gap-6 pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formFeatured}
                    onChange={(e) => setFormFeatured(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-500 bg-slate-950 border-slate-800 focus:ring-emerald-500"
                  />
                  <span className="font-semibold text-slate-200">Featured in Storefront Grid</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-500 bg-slate-950 border-slate-800 focus:ring-emerald-500"
                  />
                  <span className="font-semibold text-slate-200">Active / Published</span>
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition shadow-lg shadow-emerald-500/20"
                >
                  {modalMode === 'create' ? 'Create Product & SKU' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
