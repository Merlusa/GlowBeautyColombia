import { assetURL } from './api';
// User-supplied photos mapped to product names as explicitly approved by the owner.
// Matching names avoids tying presentation assets to database-specific IDs.
const referenceImages: Record<string, string> = {
  'crema hidratante': 'primer-pop-v1.webp',
  'labial mate': 'balsamo-miel-v1.webp',
  'labial brillo': 'gloss-retro-glow-v1.webp',
  'gloss retro glow': 'gloss-retro-glow-v1.webp',
  'bálsamo de miel': 'balsamo-miel-v1.webp',
  'balsamo de miel': 'balsamo-miel-v1.webp',
  'primer pop': 'primer-pop-v1.webp',
};

export function productImage(product: { nombre: string; imagen_url?: string | null }) {
  if (product.imagen_url) return { src: assetURL(product.imagen_url), generated: false };
  const name = product.nombre.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es-CO');
  const file = referenceImages[name];
  return { src: file ? `${import.meta.env.BASE_URL}images/productos/${file}` : null, generated: false };
}
