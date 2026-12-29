'use client';

import React, { useState } from 'react';
import { ComponentNode } from '@/lib/schemas/blueprint';

interface SellerLocationStudioProps {
  node: ComponentNode;
  storeSlug: string;
  onUpdateProps: (props: Record<string, any>) => void;
}

export const SellerLocationStudio: React.FC<SellerLocationStudioProps> = ({
  node,
  storeSlug,
  onUpdateProps,
}) => {
  const props = node.props || {};
  const [busy, setBusy] = useState<'auto' | 'gps' | 'reverse' | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const reverseGeocode = async (lat: number, lng: number, labelPrefix = 'Reverse geocoded') => {
    setBusy('reverse');
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/geo/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || (!json.city && !json.address && !json.displayName && !json.data)) {
        throw new Error(json.error || 'Could not resolve city/address from coordinates.');
      }
      const d = json.data || json;
      const city = d.city || d.town || d.village || d.district || '';
      const state = d.state || d.region || '';
      const pincode = d.pincode || d.postcode || '';
      const country = d.country || 'India';
      const formatted =
        d.address ||
        d.formattedAddress ||
        d.displayName ||
        [city, state, pincode, country].filter(Boolean).join(', ');
      onUpdateProps({
        mapLat: Number(lat.toFixed(6)),
        mapLng: Number(lng.toFixed(6)),
        mapLocation: formatted || props.mapLocation || '',
        mapCity: city,
        mapState: state,
        mapPincode: pincode,
        showMap: true,
      });
      setStatusMsg({
        kind: 'ok',
        text: `${labelPrefix}: ${[city, state, pincode].filter(Boolean).join(', ') || formatted}`,
      });
    } catch (err: any) {
      setStatusMsg({ kind: 'err', text: err?.message || 'Reverse geocoding failed.' });
    } finally {
      setBusy(null);
    }
  };

  const handleAutoMapSellerLocation = async () => {
    setBusy('auto');
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/seller/context?storeId=${encodeURIComponent(storeSlug)}`, {
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      const st = json.store || json.data?.store || json;
      const addrObj = typeof st?.address === 'object' && st?.address ? st.address : {};
      const city = st?.city || addrObj.city || '';
      const state = st?.state || addrObj.state || '';
      const pincode = st?.pincode || addrObj.pincode || '';
      const country = st?.country || addrObj.country || 'India';
      const rawAddr =
        (typeof st?.address === 'string' && st.address.trim()) ||
        addrObj.street ||
        [city, state, pincode, country].filter(Boolean).join(', ');
      const lat = Number(st?.latitude ?? addrObj.lat ?? addrObj.coordinates?.lat);
      const lng = Number(st?.longitude ?? addrObj.lng ?? addrObj.coordinates?.lng);
      const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
      const email = st?.email || st?.owner_email || st?.ownerEmail || '';
      const patch: Record<string, any> = {
        showMap: true,
        ...(st?.name ? { mapTitle: `${st.name} Store` } : {}),
        ...(rawAddr ? { mapLocation: rawAddr } : {}),
        ...(city ? { mapCity: city } : {}),
        ...(state ? { mapState: state } : {}),
        ...(pincode ? { mapPincode: pincode } : {}),
        ...(email ? { recipientEmail: email } : {}),
        ...(hasCoords ? { mapLat: Number(lat.toFixed(6)), mapLng: Number(lng.toFixed(6)) } : {}),
      };
      onUpdateProps(patch);
      if (!hasCoords && !rawAddr) {
        setStatusMsg({
          kind: 'err',
          text: 'Seller profile has no saved coordinates yet. Click "Fetch GPS" below.',
        });
      } else {
        setStatusMsg({
          kind: 'ok',
          text: hasCoords
            ? `Mapped ${city || rawAddr || 'seller store'} (${lat.toFixed(4)}, ${lng.toFixed(4)}).`
            : `Mapped address: ${rawAddr}`,
        });
      }
    } catch (err: any) {
      setStatusMsg({ kind: 'err', text: err?.message || 'Failed to load seller location.' });
    } finally {
      setBusy(null);
    }
  };

  const handleFetchGps = () => {
    setBusy('gps');
    setStatusMsg(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setBusy(null);
      setStatusMsg({ kind: 'err', text: 'Geolocation API not supported in this browser.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        onUpdateProps({
          mapLat: Number(lat.toFixed(6)),
          mapLng: Number(lng.toFixed(6)),
          showMap: true,
        });
        await reverseGeocode(lat, lng, 'GPS detected');
      },
      (err) => {
        setBusy(null);
        setStatusMsg({ kind: 'err', text: err?.message || 'Location permission denied.' });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  const handleReverseFromInputs = async () => {
    const lat = parseFloat(String(props.mapLat ?? ''));
    const lng = parseFloat(String(props.mapLng ?? ''));
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      setStatusMsg({ kind: 'err', text: 'Enter valid Latitude & Longitude first (or click Fetch GPS).' });
      return;
    }
    await reverseGeocode(lat, lng, 'City resolved');
  };

  const curLat = parseFloat(String(props.mapLat ?? ''));
  const curLng = parseFloat(String(props.mapLng ?? ''));
  const hasPreviewCoords = Number.isFinite(curLat) && Number.isFinite(curLng) && (curLat !== 0 || curLng !== 0);
  const zoom = Math.min(18, Math.max(1, parseInt(String(props.mapZoom ?? 14), 10) || 14));
  const delta = Math.max(0.002, Math.min(0.4, 180 / Math.pow(2, zoom)));
  const previewSrc = hasPreviewCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${curLng - delta}%2C${curLat - delta}%2C${curLng + delta}%2C${curLat + delta}&layer=mapnik&marker=${curLat}%2C${curLng}`
    : '';

  return (
    <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 text-[11px]">
          <span className="material-symbols-outlined text-sm notranslate" translate="no">my_location</span>
          <span>Seller Location, GPS &amp; Reverse Geocode</span>
        </span>
        {props.mapCity && (
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
            {props.mapCity}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          disabled={busy !== null}
          onClick={handleAutoMapSellerLocation}
          className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-sm notranslate" translate="no">storefront</span>
          <span>{busy === 'auto' ? 'Mapping Seller Store...' : 'Auto-Map Seller Location'}</span>
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleFetchGps}
            className="py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white border border-slate-700 font-semibold text-[10px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">gps_fixed</span>
            <span>{busy === 'gps' ? 'Locating...' : 'Fetch GPS (Lat/Lng)'}</span>
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleReverseFromInputs}
            className="py-1.5 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-[10px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-xs notranslate" translate="no">location_city</span>
            <span>{busy === 'reverse' ? 'Resolving...' : 'Reverse → City Name'}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-medium border ${
            statusMsg.kind === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] text-slate-500 block mb-0.5">Latitude</label>
          <input
            type="number"
            step="any"
            value={props.mapLat ?? ''}
            onChange={(e) => onUpdateProps({ mapLat: e.target.value === '' ? undefined : parseFloat(e.target.value) })}
            placeholder="e.g. 26.1542"
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 font-mono text-[11px] outline-none"
          />
        </div>
        <div>
          <label className="text-[10px] text-slate-500 block mb-0.5">Longitude</label>
          <input
            type="number"
            step="any"
            value={props.mapLng ?? ''}
            onChange={(e) => onUpdateProps({ mapLng: e.target.value === '' ? undefined : parseFloat(e.target.value) })}
            placeholder="e.g. 85.8918"
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 font-mono text-[11px] outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] text-slate-500 block mb-0.5">City Name</label>
          <input
            type="text"
            value={props.mapCity || ''}
            onChange={(e) => onUpdateProps({ mapCity: e.target.value })}
            placeholder="Resolved city"
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[11px] outline-none"
          />
        </div>
        <div>
          <label className="text-[10px] text-slate-500 block mb-0.5">State / Pincode</label>
          <input
            type="text"
            value={[props.mapState, props.mapPincode].filter(Boolean).join(', ')}
            onChange={(e) => {
              const parts = e.target.value.split(',').map((x) => x.trim());
              onUpdateProps({ mapState: parts[0] || '', mapPincode: parts[1] || '' });
            }}
            placeholder="State, 846004"
            className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[11px] outline-none"
          />
        </div>
      </div>

      <div>
        <label className="text-[10px] text-slate-500 block mb-0.5">Formatted Address</label>
        <input
          type="text"
          value={props.mapLocation || ''}
          onChange={(e) => onUpdateProps({ mapLocation: e.target.value })}
          placeholder="Street, City, State, Pincode"
          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-[11px] outline-none"
        />
      </div>

      {hasPreviewCoords && (
        <div className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950">
          <iframe
            title="Seller Map Preview"
            width="100%"
            height={140}
            style={{ border: 0 }}
            loading="lazy"
            src={previewSrc}
          />
        </div>
      )}
    </div>
  );
};
