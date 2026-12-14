import { api } from './api';

/** Commerce uses the same API service and cookie credentials as administration. */
export const commerceApi = api;

export type User = {
  id: number;
  nombre: string;
  correo: string;
  rol: 'administrador' | 'vendedor' | 'cliente';
  telefono?: string | null;
  direccion?: string | null;
};

export type CatalogProduct = {
  id: number;
  nombre: string;
  categoria: string;
  categoria_id: number;
  marca: string | null;
  marca_id: number | null;
  descripcion: string | null;
  imagen_url: string | null;
  precio: number | string;
  stock: number;
};

export type CatalogFilters = {
  categorias: { id: number; nombre: string }[];
  marcas: { id: number; nombre: string }[];
};

export type CartItem = {
  producto_id: number;
  nombre: string;
  imagen_url: string | null;
  categoria: string;
  marca: string | null;
  precio: number | string;
  cantidad: number;
  stock: number;
  activo: boolean;
};

export type Cart = { items: CartItem[]; total: number | string; cantidad_total: number };
export type CustomerOrder = {
  id: number;
  fecha: string;
  estado: string;
  total: number | string;
  nombre: string;
  telefono: string;
  direccion: string;
  observacion?: string | null;
  items: { producto_id: number; nombre: string; precio: number | string; cantidad: number }[];
};

export function customerError(error: unknown) {
  return error instanceof Error ? error.message : 'No se pudo completar la operación. Intenta nuevamente.';
}

export function whatsappUrl(number?: string | null, message = 'Hola, quisiera recibir atención de Glow Beauty Colombia.') {
  if (!number) return null;
  const digits = number.replace(/\D/g, '');
  return /^\d{8,15}$/.test(digits) ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}
