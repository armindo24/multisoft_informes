import 'server-only';
import { cache } from 'react';

import { getCompanyCatalog } from '@/lib/api';
import { loadUserCompanyAssignments } from '@/lib/admin-config';
import { getSessionUser } from '@/lib/auth-server';

type EmpresaEnvelope = {
  data: Array<Record<string, string>>;
  warning?: string;
} | null;

export function getEmpresaCode(item: Record<string, string>) {
  return String(
    item.cod_empresa ||
      item.Cod_Empresa ||
      item.codigo ||
      item.Codigo ||
      item.id ||
      item.value ||
      '',
  ).trim().toUpperCase();
}

function filterEmpresasByAssignments(
  empresas: Array<Record<string, string>>,
  assignments: Awaited<ReturnType<typeof loadUserCompanyAssignments>>,
  base: 'Integrado' | 'Sueldo',
) {
  const assignedCodes = Array.from(new Set(
    assignments
      .filter((item) => item.db === base)
      .map((item) => String(item.empresa || '').trim().toUpperCase())
      .filter(Boolean),
  ));

  if (!assignedCodes.length || !empresas.length) return [];

  const byCode = new Map<string, Record<string, string>>();
  for (const item of empresas) {
    const code = getEmpresaCode(item);
    if (code && !byCode.has(code)) {
      byCode.set(code, item);
    }
  }

  return assignedCodes
    .map((code) => byCode.get(code))
    .filter(Boolean) as Array<Record<string, string>>;
}

export const getScopedEmpresas = cache(async (base: 'Integrado' | 'Sueldo' = 'Integrado'): Promise<EmpresaEnvelope> => {
  const sessionUser = await getSessionUser();

  if (!sessionUser?.id) {
    return { data: [] };
  }

  // Permisos vigentes desde PostgreSQL; evita volver a consultar el usuario en la API legacy.
  let assignments: Awaited<ReturnType<typeof loadUserCompanyAssignments>>;
  try {
    assignments = await loadUserCompanyAssignments(sessionUser.id);
  } catch (error) {
    console.error('Company assignments database unavailable:', error);
    return { data: [], warning: 'No se pudo verificar el acceso a las empresas por un problema de conexión. Intenta nuevamente en unos momentos.' };
  }
  if (!assignments.some((item) => item.db === base && String(item.empresa || '').trim())) {
    return { data: [] };
  }
  const response = await getCompanyCatalog(base);

  if (Array.isArray(response?.data)) {
    return {
      ...response,
      data: filterEmpresasByAssignments(response.data, assignments, base),
    };
  }

  return { data: [], warning: 'No se pudo conectar con el servicio de datos para cargar las empresas. Intenta nuevamente en unos momentos. Si el problema continúa, contacta al administrador.' };
});

export async function getPrimaryScopedEmpresa(base: 'Integrado' | 'Sueldo' = 'Integrado') {
  const sessionUser = await getSessionUser();
  if (sessionUser?.id) {
    const assignments = await loadUserCompanyAssignments(sessionUser.id).catch(() => []);
    const firstAssigned = assignments.find((item) => item.db === base && String(item.empresa || '').trim());
    const assignedEmpresa = firstAssigned ? String(firstAssigned.empresa || '').trim().toUpperCase() : '';
    if (assignedEmpresa) return assignedEmpresa;
  }

  return null;
}
