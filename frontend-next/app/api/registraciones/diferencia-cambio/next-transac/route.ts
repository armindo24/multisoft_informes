import { getNodeApiBaseUrl } from '@/lib/node-api-url';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const API_BASE = getNodeApiBaseUrl();

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const upstream = new URL(`${API_BASE}/registraciones/diferencia-cambio/next-transac`);

    for (const [key, value] of searchParams.entries()) {
      upstream.searchParams.set(key, value);
    }

    const response = await fetch(upstream.toString(), { cache: 'no-store' });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      return NextResponse.json(
        { ok: false, message: payload?.message || 'No se pudo obtener el numero de transaccion.' },
        { status: response.status },
      );
    }

    return NextResponse.json({ ok: true, data: payload?.data || { nrotransac: 1 } });
  } catch (error) {
    console.error('Diferencia cambio next transac proxy error:', error);
    return NextResponse.json({ ok: false, message: 'No se pudo obtener el numero de transaccion.' }, { status: 500 });
  }
}
