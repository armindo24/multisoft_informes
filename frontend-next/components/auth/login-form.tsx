'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, LoaderCircle, LockKeyhole, User2 } from 'lucide-react';

function PasswordField({ id, label, value, onChange, disabled, autoComplete, minLength }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  autoComplete: string;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  function checkCapsLock(event: React.KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState('CapsLock'));
  }
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-700">{label}</label>
      <div className="flex h-11 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 pl-3 pr-1 transition focus-within:border-cyan-600 focus-within:ring-2 focus-within:ring-cyan-600/15">
        <LockKeyhole aria-hidden="true" className="size-4 shrink-0 text-slate-500" />
        <input id={id} type={visible ? 'text' : 'password'} required minLength={minLength} disabled={disabled} autoComplete={autoComplete} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={checkCapsLock} onKeyUp={checkCapsLock} onBlur={() => setCapsLock(false)} aria-describedby={capsLock ? `${id}-caps` : undefined} className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none" />
        <button type="button" disabled={disabled} onClick={() => setVisible((current) => !current)} aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${label.toLowerCase()}`} aria-pressed={visible} aria-controls={id} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-cyan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600">
          {visible ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
        </button>
      </div>
      {capsLock ? <p id={`${id}-caps`} role="status" className="mt-1.5 text-xs text-amber-700">Bloq Mayús está activado.</p> : null}
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
  const nextPath = nextParam && nextParam !== '/' ? nextParam : '/dashboard';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [requiresPasswordChange, setRequiresPasswordChange] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, ...(requiresPasswordChange ? { newPassword, confirmPassword } : {}) }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data?.message || 'No se pudo iniciar sesión.');
        setLoading(false);
        return;
      }

      if (data?.requiresPasswordChange) {
        setRequiresPasswordChange(true);
        setLoading(false);
        return;
      }

      if (data?.limitNotice) {
        window.sessionStorage.setItem('multisoft:login-notice', String(data.limitNotice));
      }

      router.push(nextPath as Route);
      router.refresh();
    } catch {
      setError('No se pudo conectar. Intenta nuevamente en unos momentos.');
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      aria-busy={loading}
      className="w-full max-w-[400px] rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_64px_rgba(0,0,0,0.22)] sm:p-7"
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-700">Acceso seguro</p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">{requiresPasswordChange ? 'Crear nueva contraseña' : 'Iniciar sesión'}</h2>
        <p className="mt-2 text-sm leading-5 text-slate-500">
          {requiresPasswordChange ? 'Define tu nueva clave para continuar.' : 'Accede con tu usuario o correo corporativo.'}
        </p>
      </div>

      {!requiresPasswordChange ? <div className="mt-6 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-700">Usuario o correo electrónico</span>
          <div className="flex items-center gap-3 h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3 transition focus-within:border-cyan-600 focus-within:ring-2 focus-within:ring-cyan-600/15">
            <User2 className="h-4 w-4 text-slate-500" />
            <input
              required
              className="min-w-0 w-full border-0 bg-transparent text-sm outline-none"
              disabled={loading}
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="usuario@empresa.com"
              autoComplete="username"
            />
          </div>
        </label>

        <PasswordField id="login-password" label="Contraseña" value={password} onChange={setPassword} disabled={loading} autoComplete="current-password" />
      </div> : null}

      {requiresPasswordChange ? (
        <div className="mt-5 space-y-4">
          <p className="rounded-xl bg-cyan-50 p-3 text-sm text-cyan-900">En tu primer ingreso debes cambiar la contraseña inicial. Usa al menos 8 caracteres y una contraseña diferente.</p>
          <PasswordField id="new-password" label="Nueva contraseña" value={newPassword} onChange={setNewPassword} disabled={loading} autoComplete="new-password" minLength={8} />
          <PasswordField id="confirm-password" label="Confirmar nueva contraseña" value={confirmPassword} onChange={setConfirmPassword} disabled={loading} autoComplete="new-password" minLength={8} />
          <button type="button" disabled={loading} onClick={() => { setRequiresPasswordChange(false); setNewPassword(''); setConfirmPassword(''); setPassword(''); setError(''); }} className="text-sm text-cyan-700">Volver al ingreso</button>
        </div>
      ) : null}

      {!requiresPasswordChange ? <div className="mt-4 flex items-center justify-end text-sm">
        <Link href="/password-reset" className="font-medium text-cyan-700 transition hover:text-cyan-800">
          ¿Olvidó su contraseña?
        </Link>
      </div> : null}

      {error ? <div role="alert" className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <button
        type="submit"
        disabled={loading}
        className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-cyan-700 px-4 text-sm font-semibold text-white transition hover:bg-cyan-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
        {loading ? 'Ingresando…' : requiresPasswordChange ? 'Guardar contraseña e ingresar' : 'Iniciar sesión'}
      </button>

      <div className="mt-5 flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
        <LockKeyhole aria-hidden="true" className="h-3.5 w-3.5" /> Acceso corporativo
      </div>
    </form>
  );
}
