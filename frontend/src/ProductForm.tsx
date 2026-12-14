import { useEffect, useState, type FormEvent } from 'react';
import { Button, Icon } from './ui';
import { api, assetURL, type Producto, type Catalogo, type Guardar } from './api';

type Props = { guardar: Guardar; onSaved: () => void; categorias: Catalogo[]; marcas: Catalogo[]; producto?: Producto; loading: boolean };

export default function ProductForm({ guardar, onSaved, categorias, marcas, producto, loading }: Props) {
  const [nombre, setNombre] = useState('');
  const [categoria, setCategoria] = useState('');
  const [marca, setMarca] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [imagen, setImagen] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [imageError, setImageError] = useState('');
  const [selectingPhoto, setSelectingPhoto] = useState(false);
  const [precio, setPrecio] = useState('');
  const [stock, setStock] = useState('0');
  const [stockMinimo, setStockMinimo] = useState('5');
  const [saving, setSaving] = useState(false);
  const editing = Boolean(producto);
  useEffect(() => {
    if (!archivo) { setPreview(imagen ? assetURL(imagen) : ''); return; }
    const url = URL.createObjectURL(archivo); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo, imagen]);
  useEffect(() => {
    setNombre(producto?.nombre || ''); setCategoria(producto?.categoria_id ? String(producto.categoria_id) : '');
    setMarca(producto?.marca_id ? String(producto.marca_id) : ''); setDescripcion(producto?.descripcion || '');
    setImagen(producto?.imagen_url || ''); setPrecio(producto ? String(producto.precio) : '');
    setArchivo(null); setImageError('');
    setStock(String(producto?.stock ?? 0)); setStockMinimo(String(producto?.stock_minimo ?? 5));
  }, [producto?.id]);

  async function registrar(e: FormEvent) {
    e.preventDefault(); if (saving || selectingPhoto) return;
    setSaving(true);
    setImageError('');
    try {
      let imagenGuardada = imagen;
      if (archivo) {
        const uploaded = await api<{ url: string }>('/api/imagenes/productos', 'POST', archivo);
        imagenGuardada = uploaded.url; setImagen(uploaded.url); setArchivo(null);
      }
      const payload = { nombre, categoria_id: Number(categoria), marca_id: marca ? Number(marca) : null, descripcion: descripcion || null, imagen_url: imagenGuardada || null, precio: Number(precio), stock_minimo: Number(stockMinimo), ...(!editing ? { stock: Number(stock) } : {}) };
      if (await guardar(editing ? `/api/productos/${producto!.id}` : '/api/productos', payload, editing ? 'PUT' : 'POST')) onSaved();
    } catch (error) { setImageError(error instanceof Error ? error.message : 'No se pudo guardar la imagen.');
    } finally { setSaving(false); }
  }

  return <form className="product-form" onSubmit={registrar} aria-label={editing ? 'Edición de producto' : 'Registro de producto'} aria-busy={saving}>
    <div className="product-form-grid">
      <section className="panel" aria-labelledby="datos-producto">
        <div className="heading"><h2 id="datos-producto"><Icon name="box" />Información general</h2></div>
        <p className="muted">Identifica el producto y sus relaciones.</p>
        <div className="product-fields">
          <label>Nombre<input required minLength={2} maxLength={120} value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej. Labial mate" /></label>
          <label htmlFor="producto-categoria">Categoría</label><select id="producto-categoria" required value={categoria} onChange={e => setCategoria(e.target.value)} disabled={loading}><option value="">Selecciona una categoría activa</option>{categorias.filter(c => c.activo || c.id === producto?.categoria_id).map(c => <option key={c.id} value={c.id}>{c.nombre}{!c.activo ? ' (inactiva, relación actual)' : ''}</option>)}</select>
          {!loading && !categorias.some(c => c.activo) && <p className="field-help">Primero <a href="#/admin/productos/categorias">registra o activa una categoría</a>.</p>}
          <label htmlFor="producto-marca">Marca (opcional)</label><select id="producto-marca" value={marca} onChange={e => setMarca(e.target.value)} disabled={loading}><option value="">Sin marca</option>{marcas.filter(m => m.activo || m.id === producto?.marca_id).map(m => <option key={m.id} value={m.id}>{m.nombre}{!m.activo ? ' (inactiva, relación actual)' : ''}</option>)}</select>
          <label>Descripción<textarea maxLength={5000} rows={4} value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="Características del producto" /></label>
        </div>
      </section>
      <section className="panel" aria-labelledby="precio-existencias">
        <div className="heading"><h2 id="precio-existencias"><Icon name="layers" />Precio e inventario</h2></div>
        <div className="product-fields">
          <label>Precio COP<input type="number" min="0.01" max="9999999999.99" step="0.01" required value={precio} onChange={e => setPrecio(e.target.value)} /></label>
          {editing ? <div className="inventory-readonly"><span>Existencias actuales</span><strong>{producto!.stock}</strong><p className="muted">Las existencias se ajustan únicamente desde <a href="#/admin/inventario">Inventario</a>.</p></div> : <label>Stock inicial<input type="number" min="0" step="1" required value={stock} onChange={e => setStock(e.target.value)} /></label>}
          <label>Stock mínimo<input type="number" min="0" step="1" required value={stockMinimo} onChange={e => setStockMinimo(e.target.value)} /></label>
          <p className="field-help">Se alerta cuando las existencias están en este valor o por debajo.</p>
          <div className="product-image-editor">
            <h3>Imagen del producto</h3>
            <p className="field-help">Agrega una foto para mostrarla en el catálogo y el carrito.</p>
            <label>Agregar imagen<input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={e => {
              const file = e.target.files?.[0]; setImageError('');
              if (!file) return;
              if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { setImageError('Selecciona una imagen JPG, PNG o WebP de máximo 5 MB.'); e.target.value = ''; return; }
              setArchivo(file);
            }} /></label>
            <p className="field-help">JPG, PNG o WebP · máximo 5 MB.</p>
            <div className="product-photo-library" aria-label="Fotos disponibles">
              {[
                ['gloss-retro-glow-v1.webp', 'Gloss Retro Glow'],
                ['balsamo-miel-v1.webp', 'Bálsamo de miel'],
                ['primer-pop-v1.webp', 'Primer Pop'],
              ].map(([file, label]) => <Button key={file} variant="secondary" disabled={saving || selectingPhoto} onClick={async () => {
                setSelectingPhoto(true); setImageError('');
                try {
                  const response = await fetch(`${import.meta.env.BASE_URL}images/productos/${file}`);
                  if (!response.ok) throw new Error('No se pudo cargar la foto seleccionada.');
                  const blob = await response.blob(); setArchivo(new File([blob], file, { type: 'image/webp' }));
                } catch (error) { setImageError(error instanceof Error ? error.message : 'No se pudo seleccionar la foto.'); }
                finally { setSelectingPhoto(false); }
              }}><img src={`${import.meta.env.BASE_URL}images/productos/${file}`} alt="" loading="lazy" /><span>{label}</span></Button>)}
            </div>
            {preview && <div className="product-upload-preview"><img key={preview} src={preview} alt="Vista previa de la imagen del producto" onError={e => { e.currentTarget.hidden = true; }} /><Button variant="ghost" disabled={saving} onClick={() => { setArchivo(null); setImagen(''); }}>Quitar imagen</Button></div>}
            <label>URL de imagen (opcional)<input type="url" maxLength={2048} disabled={saving || Boolean(archivo)} value={imagen.startsWith('/api/imagenes/productos/') ? '' : imagen} onChange={e => { setImagen(e.target.value); setImageError(''); }} placeholder="https://…" /></label>
            <p className="field-help">También puedes utilizar una URL pública en lugar de un archivo.</p>
            {imageError && <p role="alert" className="alert bad">{imageError}</p>}
          </div>
        </div>
      </section>
    </div>
    <div className="panel product-form-footer"><p className="muted">{editing ? 'La edición no modifica las existencias.' : 'El stock inicial no genera movimientos adicionales.'}</p><div className="product-form-actions">
      <Button variant="secondary" disabled={saving} onClick={() => { window.location.hash = '/admin/productos'; }}>Cancelar</Button>
      <Button type="submit" icon={editing ? 'check' : 'plus'} loading={saving} disabled={loading || !categoria || selectingPhoto}>{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Registrar producto'}</Button>
    </div></div>
  </form>;
}
