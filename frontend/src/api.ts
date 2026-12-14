export type Producto = { id: number; nombre: string; categoria: string; categoria_id?: number; marca_id?: number | null; marca?: string | null; descripcion?: string | null; imagen_url?: string | null; precio: number | string; stock: number; stock_minimo?: number; activo?: boolean; estado?: string };
export type Catalogo = { id: number; nombre: string; descripcion: string | null; activo: boolean; creado_en: string; productos_asociados: number };
export type Guardar = (path: string, body?: unknown, method?: string) => Promise<boolean>;
export const activo = (p: Producto) => p.activo !== false;
export const minimo = (p: Producto) => p.stock_minimo ?? 5;
export const bajo = (p: Producto) => activo(p) && p.stock <= minimo(p);
export const estadoProducto = (p: Producto) => !activo(p) ? 'Inactivo' : p.stock === 0 ? 'Agotado' : bajo(p) ? 'Bajo inventario' : 'Disponible';
export type Movimiento = { id: number; producto_id: number; tipo: string; cantidad: number; fecha: string; observacion?: string | null };

const configuredAPI = import.meta.env.VITE_API_URL || 'http://localhost:8000';
// Keep local cookie sessions same-site when the owner opens the 127.0.0.1 URL.
const localHosts = new Set(['localhost', '127.0.0.1']);
const apiURL = new URL(configuredAPI, window.location.origin);
if (localHosts.has(window.location.hostname) && localHosts.has(apiURL.hostname)) apiURL.hostname = window.location.hostname;
const API = apiURL.toString().replace(/\/$/, '');

export const assetURL = (value: string) => value.startsWith('/api/imagenes/productos/') ? API + value : value;

export class ApiError extends Error {
  constructor(message: string, public status: number, public retryAfter = 0) { super(message); this.name = 'ApiError'; }
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(API + path, {
    method,
    credentials: 'include',
    ...(body instanceof Blob ? { headers: { 'Content-Type': body.type || 'application/octet-stream' }, body } : body !== undefined ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/api/auth/')) window.dispatchEvent(new Event('glow-session-expired'));
    const detail = data?.detail;
    const message = typeof detail === 'string' ? detail : Array.isArray(detail)
      ? detail.map((item: { loc?: string[]; msg?: string }) => `${item.loc?.slice(1).join('.') || 'Datos'}: ${item.msg || 'Valor inválido'}`).join('. ')
      : 'No se pudo completar la operación. Intenta nuevamente.';
    const retryAfter = Number(response.headers.get('Retry-After'));
    throw new ApiError(message, response.status, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 0);
  }
  if (data === null) throw new Error('La API devolvió una respuesta no válida.');
  return data as T;
}

export const moneda = (value: number | string) => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 2,
}).format(Number(value));
