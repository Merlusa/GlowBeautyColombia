import { useEffect, useState, type FormEvent } from 'react';
import { moneda, activo, minimo, estadoProducto, type Producto, type Movimiento, type Guardar } from './api';
import { Button, Icon, Modal } from './ui';

type Props = { productos: Producto[]; movimientos: Movimiento[]; loading: boolean; disponible: boolean; section: 'productos' | 'inventario'; guardar: Guardar; initialSearch?: string; errorMessage?: string };

export function Movimientos({ movimientos, productos }: Pick<Props, 'movimientos' | 'productos'>) {
 return movimientos.length === 0 ? <p className="muted">No hay movimientos registrados.</p> : <ul className="movements">{movimientos.slice(0,8).map(m => <li className="movement" key={m.id}><div><b>{productos.find(p => p.id===m.producto_id)?.nombre || `Producto #${m.producto_id}`}</b><small>{new Date(m.fecha).toLocaleString('es-CO')} · {m.tipo==='ENTRADA' ? 'Entrada' : 'Salida'}</small>{m.observacion && <small>{m.observacion}</small>}</div><strong className={m.tipo==='ENTRADA' ? 'plus' : 'minus'}>{m.tipo==='ENTRADA' ? '+' : '−'}{m.cantidad}</strong></li>)}</ul>;
}

export default function Inventory({ productos, movimientos, loading, disponible, section, guardar, initialSearch='', errorMessage='' }: Props) {
 const [pid,setPid]=useState(''), [tipo,setTipo]=useState('ENTRADA'), [cantidad,setCantidad]=useState('1'), [obs,setObs]=useState('');
 const [saving,setSaving]=useState(false), [query,setQuery]=useState(''), [category,setCategory]=useState(''), [brand,setBrand]=useState(''), [status,setStatus]=useState('');
 const [page,setPage]=useState(1);
 const [confirmation,setConfirmation]=useState<{ producto: Producto; mode: 'delete' | 'state' } | null>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{setQuery(initialSearch);setCategory('');setBrand('');setStatus('');},[initialSearch]);
 useEffect(()=>{setPage(1);},[query,category,brand,status,productos]);
 useEffect(()=>{if(pid && !productos.some(p=>String(p.id)===pid && activo(p)))setPid('');},[productos,pid]);
 const filtered=productos.filter(p=>p.nombre.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')) && (!category || p.categoria===category) && (!brand || String(p.marca_id)===brand) && (!status || estadoProducto(p)===status));
 const pages=Math.max(1,Math.ceil(filtered.length/10));
 const current=Math.min(page,pages);
 const visible=filtered.slice((current-1)*10,current*10);
 async function movimiento(e: FormEvent) {
  e.preventDefault();if(saving)return;setSaving(true);
  try {if(await guardar('/api/movimientos',{producto_id:Number(pid),tipo,cantidad:Number(cantidad),observacion:obs || null})){setCantidad('1');setObs('');}}
  finally{setSaving(false);}
 }
 async function confirmAction(remove=false) {
  if(!confirmation || saving)return;setSaving(true);setFailed(false);
  try {
   const p=confirmation.producto;
   const result=await guardar(`/api/productos/${p.id}${remove ? '' : '/estado'}`,remove ? undefined : {activo:!activo(p)},remove ? 'DELETE' : 'PATCH');
   if(result)setConfirmation(null);else setFailed(true);
  }finally{setSaving(false);}
 }
 return <>
  <div className={`grid ${section==='inventario' ? 'inventory-grid' : 'products-list-grid'}`}>
   <section className="panel" aria-labelledby="lista-productos"><div className="heading"><div><h2 id="lista-productos"><Icon name={section==='productos' ? 'box' : 'layers'} />{section==='productos' ? 'Lista de productos' : 'Existencias actuales'}</h2><p className="muted">Consulta y organiza tus productos e inventario.</p></div><a className="button button--primary" href={section==='productos' ? '#/admin/productos/nuevo' : '#/admin/inventario/movimiento'}><Icon name="plus" />{section==='productos' ? 'Nuevo producto' : 'Registrar movimiento'}</a></div>
   <div className="filters product-filters"><label>Buscar producto<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nombre del producto" /></label>
    <div><label htmlFor="filtro-categoria">Categoría</label><select id="filtro-categoria" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas las categorías</option>{Array.from(new Set(productos.map(p=>p.categoria))).sort().map(c=><option key={c}>{c}</option>)}</select></div>
    <div><label htmlFor="filtro-marca">Marca</label><select id="filtro-marca" value={brand} onChange={e=>setBrand(e.target.value)}><option value="">Todas las marcas</option>{Array.from(new Map(productos.filter(p=>p.marca_id).map(p=>[p.marca_id,p.marca])).entries()).map(([id,name])=><option key={id} value={id!}>{name}</option>)}</select></div>
    <div><label htmlFor="filtro-estado">Disponibilidad</label><select id="filtro-estado" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Todos los estados</option>{['Disponible','Bajo inventario','Agotado','Inactivo'].map(s=><option key={s}>{s}</option>)}</select></div>
   </div>
   {loading ? <p role="status">Cargando productos…</p> : !disponible ? <p className="empty">No se pudieron consultar las existencias. Utiliza Actualizar para reintentar.</p> : <>
    {!filtered.length ? <p className="empty">{productos.length ? 'No hay productos que coincidan con la búsqueda.' : 'Aún no hay productos registrados.'}</p> : <div className="tablebox" tabIndex={0} role="region" aria-label="Lista de productos"><table className="responsive-table product-table"><thead><tr><th>Producto</th><th>Categoría</th><th>Marca</th><th>Precio</th><th>Existencias</th><th>Stock mínimo</th><th>Estado</th>{section==='productos' && <th>Acciones</th>}</tr></thead><tbody>{visible.map(p=><tr key={p.id}>
     <td data-label="Producto"><b>{p.nombre}</b><small>#{p.id}</small></td><td data-label="Categoría">{p.categoria}</td><td data-label="Marca">{p.marca || 'Sin marca'}</td><td data-label="Precio" className="nowrap">{moneda(p.precio)}</td><td data-label="Existencias">{p.stock}</td><td data-label="Stock mínimo">{minimo(p)}</td><td data-label="Estado"><span className={`badge ${!activo(p) ? 'inactive' : p.stock===0 ? 'bad' : p.stock<=minimo(p) ? 'low' : 'stock'}`}>{estadoProducto(p)}</span></td>
     {section==='productos' && <td data-label="Acciones"><div className="row-actions"><a className="button button--ghost button--icon" href={`#/admin/productos/${p.id}`} aria-label={`Ver ${p.nombre}`} title="Consultar"><Icon name="eye" /></a><a className="button button--ghost button--icon" href={`#/admin/productos/${p.id}/editar`} aria-label={`Editar ${p.nombre}`} title="Editar"><Icon name="edit" /></a><Button variant={activo(p) ? 'ghost' : 'secondary'} icon="check" iconOnly aria-label={`${activo(p) ? 'Desactivar' : 'Activar'} ${p.nombre}`} title={activo(p) ? 'Desactivar' : 'Activar'} onClick={()=>{setConfirmation({producto:p,mode:'state'});setFailed(false);}} /><Button variant="danger" icon="trash" iconOnly aria-label={`Eliminar ${p.nombre}`} title="Eliminar o desactivar" onClick={()=>{setConfirmation({producto:p,mode:'delete'});setFailed(false);}} /></div></td>}
    </tr>)}</tbody></table></div>}
    <div className="table-footer"><p className="muted">{filtered.length} de {productos.length} productos</p>{pages>1 && <nav className="pagination" aria-label="Paginación de productos"><Button variant="secondary" disabled={current===1} onClick={()=>setPage(current-1)}>Anterior</Button><span>Página {current} de {pages}</span><Button variant="secondary" disabled={current===pages} onClick={()=>setPage(current+1)}>Siguiente</Button></nav>}</div>
   </>}
   </section>
   {section==='inventario' && <section className="panel" aria-labelledby="titulo-movimiento"><h2 id="titulo-movimiento" tabIndex={-1}>Movimiento de inventario</h2><p className="muted">Registrar entradas y salidas de productos activos.</p><form onSubmit={movimiento}>
    <label htmlFor="movimiento-producto">Producto</label><select id="movimiento-producto" required value={pid} onChange={e=>setPid(e.target.value)}><option value="">Selecciona un producto</option>{productos.filter(activo).map(p=><option key={p.id} value={p.id}>{p.nombre} · stock {p.stock}</option>)}</select>
    <div className="two"><div><label htmlFor="movimiento-tipo">Tipo</label><select id="movimiento-tipo" value={tipo} onChange={e=>setTipo(e.target.value)}><option value="ENTRADA">Entrada</option><option value="SALIDA">Salida</option></select></div><label>Cantidad<input type="number" min="1" step="1" required value={cantidad} onChange={e=>setCantidad(e.target.value)} /></label></div>
    <label>Observación<input maxLength={300} value={obs} onChange={e=>setObs(e.target.value)} placeholder="Motivo del movimiento" /></label><div className="form-actions"><Button type="submit" icon="check" loading={saving} disabled={!disponible || loading || !productos.some(activo)}>Registrar movimiento</Button></div>
   </form></section>}
  </div>
  <section className="panel history"><div className="heading"><h2>Últimos movimientos</h2><span className="eyebrow">Los 8 más recientes</span></div>{loading ? <p role="status">Cargando movimientos…</p> : disponible ? <Movimientos movimientos={movimientos} productos={productos} /> : <p className="muted">Historial no disponible. Reintenta la consulta.</p>}</section>
  {confirmation && <Modal title={confirmation.mode==='delete' ? 'Eliminar producto' : activo(confirmation.producto) ? 'Desactivar producto' : 'Activar producto'} onClose={()=>setConfirmation(null)} busy={saving}>
   <p>Producto: <strong>{confirmation.producto.nombre}</strong></p><p className="muted">Desactivar conserva los registros históricos e impide nuevos movimientos. La eliminación física solo se permite cuando no hay registros relacionados.</p>
   {confirmation.mode==='delete' && movimientos.some(m=>m.producto_id===confirmation.producto.id) && <p className="alert bad">Tiene movimientos asociados; puedes desactivarlo para conservar el historial.</p>}
   {failed && <p role="alert" className="alert bad">{errorMessage || 'La operación no se pudo completar.'}</p>}
   <div className="modal-actions"><Button variant="secondary" disabled={saving} onClick={()=>setConfirmation(null)}>Cancelar</Button>
    {(confirmation.mode==='state' || activo(confirmation.producto)) && <Button loading={saving} onClick={()=>void confirmAction()}>{activo(confirmation.producto) ? 'Confirmar desactivación' : 'Confirmar activación'}</Button>}
    {confirmation.mode==='delete' && <Button variant="danger" loading={saving} disabled={movimientos.some(m=>m.producto_id===confirmation.producto.id)} onClick={()=>void confirmAction(true)}>Eliminar definitivamente</Button>}
   </div>
  </Modal>}
 </>;
}
