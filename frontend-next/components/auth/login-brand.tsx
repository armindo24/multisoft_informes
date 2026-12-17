'use client';

import { useEffect, useState } from 'react';
import { brandShortName, getBranding, getLogoBackgroundClasses, resolveBrandAssetUrl } from '@/lib/branding';
import { SoftwareOwnerMark } from '@/components/ui/software-owner-mark';

export function LoginBrand() {
  const [branding, setBranding] = useState(getBranding);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/config/branding?empresa=GLOBAL', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) return;
        const payload = await response.json();
        if (!controller.signal.aborted && payload.ok && payload.data) {
          const data = payload.data;
          setBranding((current) => ({ ...current, clientName: data.clientName || current.clientName, logoUrl: data.logoUrl || current.logoUrl, tagline: data.tagline || current.tagline, logoBackground: data.logoBackground || current.logoBackground }));
        }
      } catch { /* La identidad de respaldo permite ingresar aunque falle la configuracion. */ }
    }
    void load();
    return () => controller.abort();
  }, []);

  if (!branding.logoUrl && branding.clientName.toLowerCase() === 'multisoft') return <SoftwareOwnerMark light compact />;

  return (
    <div className="flex min-w-0 items-center gap-3">
      {branding.logoUrl && !logoFailed ? (
        <div className={`flex h-12 max-w-[170px] shrink-0 items-center rounded-xl px-2 ${getLogoBackgroundClasses(branding.logoBackground, true)}`}>
          <img src={resolveBrandAssetUrl(branding.logoUrl)} alt={`Logo de ${branding.clientName}`} onError={() => setLogoFailed(true)} className="max-h-full w-auto max-w-full object-contain" />
        </div>
      ) : <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-cyan-700 text-sm font-semibold text-white">{brandShortName(branding.clientName)}</span>}
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold uppercase tracking-[0.16em] text-cyan-300">{branding.clientName}</p>
        <p className="mt-1 text-xs text-slate-300">{branding.tagline}</p>
      </div>
    </div>
  );
}
