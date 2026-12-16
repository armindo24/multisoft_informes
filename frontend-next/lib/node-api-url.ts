// NODE_API_URL se resuelve en el servidor al arrancar el servicio.
// NEXT_PUBLIC_NODE_API_URL puede quedar fijada al compilar Next.js.
export function getNodeApiBaseUrl() {
  return (
    process.env.NODE_API_URL ||
    process.env.NEXT_PUBLIC_NODE_API_URL ||
    'http://127.0.0.1:3000/api/v1'
  ).replace(/\/+$/, '');
}
