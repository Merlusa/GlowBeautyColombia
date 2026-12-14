import { useState, type FormEvent } from 'react';
import { type Catalogo, type Guardar } from './api';
import { Button, Icon } from './ui';

export default function CatalogManager({ kind, records, loading, disponible, guardar }: { kind: 'categorias' | 'marcas'; records: Catalogo[]; loading: boolean; disponible: boolean; guardar: Guardar }) {
  const singular = kind === 'categorias' ? 'categoría' : 'marca';
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Catalogo | null>(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [saving, setSaving] = useState(false);
  function reset() { setEditing(null); setNombre(''); setDescripcion(''); }
  async function submit(e: FormEvent) {
    e.preventDefault(); if (saving) return;
    setSaving(true);
    try { if (await guardar(`/api/${kind}${editing ? '/' + editing.id : ''}`, { nombre, descripcion: descripcion || null, activo: editing?.activo ?? true }, editing ? 'PUT' : 'POST')) reset(); }
    finally { setSaving(false); }
  }
  async function toggle(record: Catalogo) {
    setSaving(true);
    try { if (await guardar(`/api/${kind}/${record.id}/estado`, { activo: !record.activo }, 'PATCH') && editing?.id === record.id) reset(); }
    finally { setSaving(false); }
  }
  const filtered = records.filter(r => r.nombre.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')));
  return <div className="grid catalog-grid">
    <section className="panel"><div className="heading"><h2><Icon name="tag" />{kind === 'categorias' ? 'Categorías' : 'Marcas'} registradas</h2><span className="badge pending">{disponible ? records.length : '—'}</span></div>
      <label>Buscar {singular}<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nombre" /></label>
      {loading ? <p role="status">Cargando…</p> : !disponible ? <p className="empty">No se pudo consultar la información. Reintenta con Actualizar.</p> : !filtered.length ? <p className="empty">{records.length ? 'No hay coincidencias.' : `Aún no hay ${kind === 'categorias' ? 'categorías' : 'marcas'} registradas.`}</p> : <div className="tablebox"><table className="responsive-table"><thead><tr><th>Nombre</th><th>Productos</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{filtered.map(r => <tr key={r.id}>
        <td data-label="Nombre"><b>{r.nombre}</b><small>{r.descripcion || 'Sin descripción'}</small><small>{new Date(r.creado_en).toLocaleDateString('es-CO')}</small></td><td data-label="Productos">{r.productos_asociados}</td><td data-label="Estado"><span className={`badge ${r.activo ? 'stock' : 'inactive'}`}>{r.activo ? 'Activa' : 'Inactiva'}</span></td>
        <td data-label="Acciones"><div className="row-actions"><Button variant="ghost" icon="edit" iconOnly disabled={saving} aria-label={`Editar ${r.nombre}`} onClick={() => { setEditing(r); setNombre(r.nombre); setDescripcion(r.descripcion || ''); document.getElementById('catalogo-nombre')?.focus(); }} /><Button variant={r.activo ? 'danger' : 'secondary'} disabled={saving} onClick={() => void toggle(r)}>{r.activo ? 'Desactivar' : 'Activar'}</Button></div></td>
      </tr>)}</tbody></table></div>}
    </section>
    <section className="panel"><h2>{editing ? 'Editar' : 'Registrar'} {singular}</h2><p className="muted">{editing ? 'Los cambios conservan los productos asociados.' : 'Se registrará como activa y estará disponible para nuevos productos.'}</p>
      <form onSubmit={submit} aria-label={`Formulario de ${singular}`}><label>Nombre<input id="catalogo-nombre" required minLength={2} maxLength={kind === 'categorias' ? 80 : 120} value={nombre} onChange={e => setNombre(e.target.value)} /></label><label>Descripción<textarea rows={4} maxLength={2000} value={descripcion} onChange={e => setDescripcion(e.target.value)} /></label>
        <div className="form-actions">{editing && <Button variant="secondary" disabled={saving} onClick={reset}>Cancelar edición</Button>}<Button type="submit" loading={saving}>{editing ? 'Guardar cambios' : `Registrar ${singular}`}</Button></div>
      </form><p className="muted catalog-help">Desactivar conserva las relaciones y evita nuevas asignaciones. No se eliminan registros históricos.</p>
    </section>
  </div>;
}
