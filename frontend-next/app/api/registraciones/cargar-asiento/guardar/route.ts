import { getNodeApiBaseUrl } from '@/lib/node-api-url';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const API_BASE = getNodeApiBaseUrl();

function readableError(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    const data = value as Record<string, unknown>;
    return readableError(data.message) || readableError(data.error) || readableError(data.data) || JSON.stringify(value);
  }
  return String(value);
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const response = await fetch(`${API_BASE}/registraciones/cargar-asiento/guardar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      return NextResponse.json(
        { ok: false, message: readableError(payload?.message) || readableError(payload?.error) || readableError(payload?.data?.message) || readableError(payload?.data?.error) || readableError(payload?.data) || 'No se pudo grabar el asiento.' },
        { status: response.status },
      );
    }

    return NextResponse.json({ ok: true, data: payload?.data || payload });
  } catch (error) {
    console.error('Cargar asiento guardar proxy error:', error);
    return NextResponse.json({ ok: false, message: 'No se pudo grabar el asiento.' }, { status: 500 });
  }
}
