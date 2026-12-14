import { useCallback, useEffect, useState } from 'react';
import { api, moneda } from './api';
import { Button, Modal } from './ui';

type Pedido = { id: number; fecha: string; estado: string; total: string | number; nombre: string; telefono: string; direccion: string; items: { producto_id: number; nombre: string; precio: string | number; cantidad: number }[] };

export default function AdminOrders({ onChanged }: { onChanged: () => Promise<void> }) {
  const [orders, setOrders] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [selected, setSelected] = useState<Pedido | null>(null);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setOrders(await api<Pedido[]>('/api/pedidos')); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron consultar los pedidos.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function confirm() {
    if (!selected || saving) return;
    setSaving(true); setError(''); setMessage('');
    try {
      await api(`/api/pedidos/${selected.id}/confirmar`, 'PATCH');
      setSelected(null); setMessage('Pedido confirmado. Las existencias y sus movimientos se actualizaron una sola vez.'); await onChanged(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo confirmar el pedido.'); }
    finally { setSaving(false); }
  }
  return <section className="panel">
    <div className="heading"><h2>Pedidos de clientes</h2><Button variant="secondary" onClick={() => void load()} loading={loading}>Actualizar pedidos</Button></div>
    {error && !selected && <p className="alert bad" role="alert">{error}</p>}{message && <p className="alert good" role="status">{message}</p>}
    {loading ? <p role="status">Cargando pedidos…</p> : !orders.length ? <p className="empty">Todavía no hay pedidos registrados.</p> : <div className="tablebox"><table className="responsive-table"><thead><tr><th>Pedido</th><th>Cliente</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{orders.map(o => <tr key={o.id}><td data-label="Pedido"><b>#{o.id}</b><small>{new Date(o.fecha).toLocaleString('es-CO')}</small></td><td data-label="Cliente"><b>{o.nombre}</b><small>{o.telefono}</small><small>{o.direccion}</small></td><td data-label="Total">{moneda(o.total)}</td><td data-label="Estado"><span className={`badge ${o.estado === 'Pendiente' ? 'low' : 'stock'}`}>{o.estado}</span></td><td data-label="Acciones"><Button variant="secondary" onClick={() => { setError(''); setSelected(o); }}>Ver pedido #{o.id}</Button></td></tr>)}</tbody></table></div>}
    {selected && <Modal title={`Pedido #${selected.id}`} onClose={() => setSelected(null)} busy={saving}>
      <p><strong>{selected.nombre}</strong><br />{selected.telefono}<br />{selected.direccion}</p>
      <ul>{selected.items.map((item, i) => <li key={`${item.producto_id}-${i}`}>{item.nombre} · {item.cantidad} × {moneda(item.precio)}</li>)}</ul>
      <p><strong>Total: {moneda(selected.total)}</strong></p><p className="muted">La confirmación comprueba existencias y registra la salida de inventario. No implica un pago recibido.</p>
      {error && <p role="alert" className="alert bad">{error}</p>}
      <div className="modal-actions"><Button variant="secondary" disabled={saving} onClick={() => setSelected(null)}>Cerrar</Button>{selected.estado === 'Pendiente' && <Button loading={saving} onClick={() => void confirm()}>Confirmar pedido</Button>}</div>
    </Modal>}
  </section>;
}
