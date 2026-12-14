import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { api, bajo, minimo, type Producto, type Movimiento, type Catalogo } from './api';
import Inventory, { Movimientos } from './Inventory';
import ProductForm from './ProductForm';
import ProductDetail from './ProductDetail';
import CatalogManager from './CatalogManager';
import { Button, HeaderPopover, Icon } from './ui';
import type { User, CustomerOrder } from './commerceApi';
import AdminOrders from './AdminOrders';

type Section = 'inicio' | 'ventas' | 'productos' | 'inventario' | 'compras' | 'pedidos' | 'clientes' | 'promociones' | 'reportes' | 'configuracion';
const sections: { id: Section; label: string; icon: string; pending?: boolean }[] = [
  { id: 'inicio', label: 'Inicio', icon: 'home' },
  { id: 'ventas', label: 'Ventas', icon: 'cart', pending: true },
  { id: 'productos', label: 'Productos', icon: 'box' },
  { id: 'inventario', label: 'Inventario', icon: 'layers' },
  { id: 'compras', label: 'Compras', icon: 'bag', pending: true },
  { id: 'pedidos', label: 'Pedidos', icon: 'box' },
  { id: 'clientes', label: 'Clientes', icon: 'users', pending: true },
  { id: 'promociones', label: 'Promociones', icon: 'tag', pending: true },
  { id: 'reportes', label: 'Reportes', icon: 'chart', pending: true },
  { id: 'configuracion', label: 'Configuración', icon: 'settings', pending: true },
];
function route() { return window.location.hash.replace(/^#\/?/, '').replace(/^admin\/?/, '') || 'inicio'; }

export default function AdminApp({ user, onLogout }: { user: User; onLogout: () => Promise<void> }) {
  const [location, setLocation] = useState(route);
  const section = sections.find(s => s.id === location.split('/')[0]);
  const isNewProduct = location === 'productos/nuevo';
  const productRoute = /^productos\/(\d+)(\/editar)?$/.exec(location);
  const isEditingProduct = Boolean(productRoute?.[2]);
  const productPending = location === 'productos/categorias' ? 'Categorías' : location === 'productos/marcas' ? 'Marcas' : '';
  const isProductList = section?.id === 'productos' && !isNewProduct && !productPending && !productRoute;
  const pageTitle = section?.id === 'productos' ? isNewProduct ? 'Agregar producto' : isEditingProduct ? 'Editar producto' : productRoute ? 'Detalle del producto' : productPending || 'Todos los productos' : section?.id === 'inicio' ? 'Panel del Administrador' : section?.id === 'inventario' ? 'Gestión de Inventario' : section?.label || 'Página no encontrada';
  const pageDescription = isNewProduct ? 'Registra un producto con su categoría, precio y existencias iniciales.' : section?.id === 'productos' ? productPending ? 'Organización del catálogo de productos.' : 'Consulta y administra los productos de tu negocio.' : section?.id === 'inicio' ? 'Una mirada a tu negocio, todo en un solo lugar.' : section?.id === 'inventario' ? 'Controla existencias, entradas y salidas.' : 'Evolucionamos contigo, paso a paso.';
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [categorias, setCategorias] = useState<Catalogo[]>([]);
  const [marcas, setMarcas] = useState<Catalogo[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const selectedProduct = productRoute ? productos.find(p => p.id === Number(productRoute[1])) : undefined;
  const [loading, setLoading] = useState(true);
  const [disponible, setDisponible] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [actualizado, setActualizado] = useState<Date | null>(null);
  const [search, setSearch] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const previousLocation = useRef(location);
  const requestId = useRef(0);
  const preserveConfirmation = useRef(false);

  const cargar = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true); setError(''); setDisponible(false);
    try {
      const [p, m, c, b, o] = await Promise.all([api<Producto[]>('/api/productos'), api<Movimiento[]>('/api/movimientos'), api<Catalogo[]>('/api/categorias'), api<Catalogo[]>('/api/marcas'), api<CustomerOrder[]>('/api/pedidos')]);
      if (id !== requestId.current) return;
      setProductos(p); setMovimientos(m); setCategorias(c); setMarcas(b); setOrders(o); setDisponible(true); setActualizado(new Date());
    } catch (e) {
      if (id === requestId.current) setError(e instanceof Error ? e.message : 'No se pudo conectar con la API.');
    } finally { if (id === requestId.current) setLoading(false); }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => {
    const change = () => {
      const next = route();
      setLocation(next); setMenu(false); setSearch('');
      if (!preserveConfirmation.current || next !== 'productos') { setOk(''); setError(''); }
      preserveConfirmation.current = false;
    };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    document.title = `${pageTitle} · Glow Beauty Colombia`;
    if (previousLocation.current === location) return;
    previousLocation.current = location;
    const target = location === 'productos/nuevo' ? document.getElementById('titulo-nuevo') : location === 'inventario/movimiento' ? document.getElementById('titulo-movimiento') : heading.current;
    target?.focus({ preventScroll: true });
    if (location === 'inventario/movimiento') target?.scrollIntoView({ block: 'center' });
    else window.scrollTo(0, 0);
  }, [location, pageTitle]);
  useEffect(() => {
    if (!menu) return;
    const desktop = window.matchMedia('(min-width: 1025px)');
    const close = () => { setMenu(false); menuButton.current?.focus(); };
    const onResize = () => { if (desktop.matches) close(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        const links = Array.from(sidebar.current?.querySelectorAll<HTMLElement>('a, button:not(:disabled)') || []).filter(element => element.getClientRects().length > 0);
        if (!links?.length) return;
        const first = links[0], last = links[links.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    sidebar.current?.querySelector<HTMLElement>('a')?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey); desktop.addEventListener('change', onResize);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKey); desktop.removeEventListener('change', onResize); };
  }, [menu]);

  async function guardar(path: string, body?: unknown, method = 'POST') {
    setError(''); setOk('');
    try {
      await api(path, method, body);
      setOk('Operación registrada correctamente.');
      await cargar();
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : 'La operación falló.'); return false; }
  }

  const ready = disponible && !loading;
  const valor = (n: number) => loading ? 'Cargando…' : ready ? n.toLocaleString('es-CO') : 'No disponible';
  const bajos = productos.filter(bajo);
  const pendientes = section?.pending;
  const acciones = [
    { label: 'Gestionar productos', href: '#/admin/productos', icon: 'box', color: 'lilac' },
    { label: 'Registrar movimiento', href: '#/admin/inventario/movimiento', icon: 'layers', color: 'blue' },
    { label: 'Registrar venta', href: '#/admin/ventas', icon: 'cart', color: 'green', pending: true },
    { label: 'Registrar compra', href: '#/admin/compras', icon: 'bag', color: 'peach', pending: true },
    { label: 'Ver pedidos', href: '#/admin/pedidos', icon: 'box', color: 'lilac' },
    { label: 'Consultar reportes', href: '#/admin/reportes', icon: 'chart', color: 'blue', pending: true },
  ];

  const term = search.trim().toLocaleLowerCase('es');
  const sectionResults = sections.filter(s => s.label.toLocaleLowerCase('es').includes(term));
  const productResults = ready ? productos.filter(p => `${p.nombre} ${p.categoria}`.toLocaleLowerCase('es').includes(term)).slice(0, 5) : [];
  let productSearch = '';
  if (location.startsWith('productos/buscar/')) {
    try { productSearch = decodeURIComponent(location.slice('productos/buscar/'.length)); } catch { productSearch = ''; }
  }

  return <div className={`layout ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <a className="skip-link" href="#contenido" onClick={e => { e.preventDefault(); heading.current?.focus(); }}>Saltar al contenido</a>
    {menu && <button className="menu-overlay" aria-label="Cerrar menú" tabIndex={-1} onClick={() => { setMenu(false); menuButton.current?.focus(); }} />}
    <aside className={`sidebar ${menu ? 'is-open' : ''}`} id="menu-principal" ref={sidebar} aria-label="Menú principal" role={menu ? 'dialog' : undefined} aria-modal={menu || undefined}>
      <a href="#/admin/inicio" className="brand" aria-label="Glow Beauty Colombia, inicio"><span className="brand-mark"><Icon name="lotus" /></span><span className="brand-name">Glow Beauty</span><span className="brand-country">COLOMBIA</span></a>
      <Button className="close-menu" variant="ghost" icon="close" onClick={() => { setMenu(false); menuButton.current?.focus(); }} aria-label="Cerrar menú">Cerrar</Button>
      <nav aria-label="Administración">{sections.map((s, index) => <Fragment key={s.id}>
        <a className={`nav-link ${index === 6 || index === 9 ? 'nav-group-start' : ''} ${section?.id === s.id ? 'active' : ''}`} href={`#/admin/${s.id}`} aria-label={s.label} title={collapsed ? `${s.label}${s.pending ? ' · Módulo pendiente' : ''}` : undefined} aria-current={location === s.id ? 'page' : undefined}><Icon name={s.icon} /><span className="nav-label">{s.label}</span>{s.pending && <span className="pending-dot" aria-label="Módulo pendiente" title="Módulo pendiente" />}</a>
        {section?.id === s.id && (s.id === 'productos' || s.id === 'inventario') && <div className="nav-submenu" role="group" aria-label={`Opciones de ${s.label.toLocaleLowerCase('es')}`}>
          <a href={`#/admin/${s.id}`} aria-current={location === s.id ? 'page' : undefined}>{s.id === 'productos' ? 'Todos los productos' : 'Existencias e historial'}</a>
          <a href={s.id === 'productos' ? '#/admin/productos/nuevo' : '#/admin/inventario/movimiento'} aria-current={location === (s.id === 'productos' ? 'productos/nuevo' : 'inventario/movimiento') ? 'page' : undefined}>{s.id === 'productos' ? 'Agregar producto' : 'Registrar movimiento'}</a>
          {s.id === 'productos' && <>
            <a href="#/admin/productos/categorias" aria-current={location === 'productos/categorias' ? 'page' : undefined}>Categorías</a>
            <a href="#/admin/productos/marcas" aria-current={location === 'productos/marcas' ? 'page' : undefined}>Marcas</a>
          </>}
        </div>}
      </Fragment>)}</nav>
      <Button className="collapse-toggle" variant="ghost" icon={collapsed ? 'expand' : 'collapse'} aria-label={collapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'} aria-expanded={!collapsed} onClick={() => setCollapsed(v => !v)}><span>{collapsed ? '' : 'Contraer menú'}</span></Button>
      <div className="sidebar-footer"><span className="status-dot" /> Gestión del negocio<small>Glow Beauty Colombia</small></div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <button className="menu-toggle button button--ghost button--icon" ref={menuButton} onClick={() => setMenu(v => !v)} aria-expanded={menu} aria-controls="menu-principal" aria-label="Abrir menú"><Icon name="menu" /></button>
        <div className="search-wrap">
          <label htmlFor="global-search" className="sr-only">Buscar secciones y productos</label><Icon name="search" />
          <input id="global-search" type="search" placeholder="Buscar productos o secciones…" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setSearch(''); }} aria-controls={term ? 'resultados-secciones' : undefined} />
          {term && <ul id="resultados-secciones" className="search-results" aria-label="Resultados de búsqueda">
            {sectionResults.map(s => <li key={s.id}><a href={`#/admin/${s.id}`} onClick={() => setSearch('')}><Icon name={s.icon} /><span>{s.label}</span>{s.pending && <small>Pendiente</small>}</a></li>)}
            {productResults.map(p => <li key={`p-${p.id}`}><a href={`#/admin/productos/buscar/${encodeURIComponent(p.nombre)}`} onClick={() => setSearch('')}><Icon name="box" /><span>{p.nombre}<small>{p.categoria} · Producto</small></span></a></li>)}
            {!sectionResults.length && !productResults.length && <li className="no-results">No se encontraron coincidencias{ready ? '.' : '. Los productos no están disponibles hasta completar la consulta.'}</li>}
          </ul>}
        </div>
        <div className="header-actions">
          <HeaderPopover id="alertas-inventario" label="Notificaciones de inventario" className="notifications" trigger={<><Icon name="bell" />{ready && bajos.length > 0 && <span className="notification-dot" />}<span className="sr-only">{ready ? `${bajos.length} alertas de stock` : 'Alertas no disponibles'}</span></>}>
            <div className="popover-heading"><h2>Alertas de inventario</h2><span className="badge pending">{ready ? bajos.length : '—'}</span></div>
            <p className="muted">Productos activos en su mínimo configurado o por debajo.</p>
            {!ready ? <p className="empty">{loading ? 'Consultando existencias…' : 'No se pudieron consultar las alertas.'}</p> : bajos.length ? <ul className="notification-list">{bajos.slice(0, 5).map(p => <li key={p.id}><span className="notification-icon"><Icon name="box" /></span><span><b>{p.nombre}</b><small>{p.stock === 0 ? 'Sin existencias' : `${p.stock} unidades disponibles`}</small></span></li>)}</ul> : <p className="empty">No hay productos con stock bajo.</p>}
            <a className="button button--secondary" href="#/admin/inventario">Consultar inventario<Icon name="arrow" /></a>
          </HeaderPopover>
          <span className="header-divider" />
          <HeaderPopover id="perfil-contextual" label="Abrir menú de perfil" className="profile-menu" trigger={<><span className="avatar"><Icon name="users" /></span><span className="profile-label">{user.nombre}<small>Administrador</small></span><Icon name="chevron" /></>}>
            <p className="eyebrow">MI CUENTA</p><h2>{user.nombre}</h2><p className="muted">{user.correo} · Administrador</p>
            <p className="muted">Sesión autenticada con permisos administrativos.</p>
            <div className="context-links"><a href="#/admin/inicio"><Icon name="home" />Ir al panel</a><a href="#/admin/configuracion"><Icon name="settings" />Configuración y estado del acceso</a><Button variant="ghost" icon="refresh" onClick={() => void cargar()} loading={loading}>Actualizar datos</Button><a href="#/catalogo"><Icon name="bag" />Ver catálogo</a><Button variant="ghost" onClick={() => void onLogout().catch(() => setError('No se pudo cerrar la sesión. Intenta nuevamente.'))}>Cerrar sesión</Button></div>
          </HeaderPopover>
        </div>
      </header>
      <main id="contenido" data-section={section?.id}>
        <div className="page-heading"><div><p className="eyebrow">GLOW BEAUTY COLOMBIA / {section?.label || 'Navegación'}</p><h1 id={isNewProduct ? 'titulo-nuevo' : undefined} tabIndex={-1} ref={heading}>{pageTitle}</h1><p>{pageDescription}</p></div>{!isNewProduct && <Button variant="secondary" className="refresh" icon="refresh" onClick={() => void cargar()} loading={loading}>{loading ? 'Actualizando…' : 'Actualizar'}</Button>}</div>
        {error && <div className="alert bad" role="alert">{error} {disponible ? '' : 'Los indicadores no están disponibles hasta completar la consulta.'}</div>}
        {ok && <div className="alert good" role="status">{ok}</div>}
        {(section?.id === 'inicio' || isProductList || section?.id === 'inventario') && <>
          <div className="data-caption"><span className={`status-dot ${ready ? '' : 'offline'}`} />{loading ? 'Consultando la API…' : ready ? `Datos de la API · Actualizados a las ${actualizado?.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}` : 'Sin datos actuales de la API'}</div>
          <section className="stats" aria-label="Resumen del negocio" aria-busy={loading}>
            <article className="stat lilac"><span className="stat-icon"><Icon name="box" /></span><div><span>Productos registrados</span><strong>{valor(productos.length)}</strong></div></article>
            <article className="stat blue"><span className="stat-icon"><Icon name="layers" /></span><div><span>Unidades en inventario</span><strong>{valor(productos.reduce((n, p) => n + p.stock, 0))}</strong></div></article>
            {section.id === 'inicio' ? <><article className="stat green"><span className="stat-icon"><Icon name="cart" /></span><div><span>Ventas del mes</span><strong className="pending-value">Módulo pendiente</strong></div></article><article className="stat peach"><span className="stat-icon"><Icon name="box" /></span><div><span>Pedidos pendientes</span><strong>{valor(orders.filter(order => order.estado === 'Pendiente').length)}</strong></div></article></> : <><article className="stat peach"><span className="stat-icon"><Icon name="alert" /></span><div><span>Bajo inventario</span><strong>{valor(bajos.length)}</strong></div></article><article className="stat green"><span className="stat-icon"><Icon name="layers" /></span><div><span>Movimientos registrados</span><strong>{valor(movimientos.length)}</strong></div></article></>}
          </section>
        </>}
        {section?.id === 'inicio' && <>
          <div className="grid dashboard-grid">
            <section className="panel sales-panel"><div className="heading"><h2><Icon name="chart" />Ventas de los últimos 7 días</h2></div><div className="pending-chart"><span className="large-icon"><Icon name="chart" /></span><span className="badge pending">Módulo pendiente</span><h3>Tu evolución, próximamente aquí</h3><p>El gráfico estará disponible cuando se implemente el registro de ventas.</p><a href="#/admin/ventas" className="text-link">Ver estado del módulo <Icon name="arrow" /></a></div></section>
            <section className="panel"><div className="heading"><h2><Icon name="alert" />Productos con bajo inventario</h2><a href="#/admin/inventario" className="text-link">Ver inventario</a></div><p className="muted">Alertas según el stock mínimo individual de cada producto.</p>{loading ? <p role="status">Cargando alertas…</p> : !ready ? <p className="empty">No se pudieron consultar las alertas.</p> : bajos.length === 0 ? <p className="empty">{productos.length === 0 ? 'Registra productos para consultar sus existencias.' : 'No hay productos con stock bajo.'}</p> : <><div className="tablebox" tabIndex={0} role="region" aria-label="Productos con stock bajo"><table><thead><tr><th>Producto</th><th>Existencias</th><th>Alerta</th></tr></thead><tbody>{bajos.slice().sort((a, b) => a.stock - b.stock).slice(0, 5).map(p => <tr key={p.id}><td><b>{p.nombre}</b><small>{p.categoria} · Mínimo {minimo(p)}</small></td><td className="minus"><b>{p.stock}</b></td><td><span className="badge low">{p.stock === 0 ? 'Agotado' : 'Bajo inventario'}</span></td></tr>)}</tbody></table></div>{bajos.length > 5 && <p className="muted">Mostrando 5 de {bajos.length} productos con alerta.</p>}</>}</section>
          </div>
          <section className="quick-section" aria-labelledby="accesos"><h2 id="accesos">Accesos rápidos</h2><div className="quick-grid">{acciones.map(a => <a className={`quick-card ${a.color}`} href={a.href} key={a.label}><Icon name={a.icon} /><span>{a.label}</span>{a.pending && <small>Pendiente</small>}</a>)}</div></section>
          <section className="panel history"><div className="heading"><h2>Actividad de inventario</h2><a className="text-link" href="#/admin/inventario">Ver movimientos</a></div>{loading ? <p role="status">Cargando actividad…</p> : ready ? <Movimientos movimientos={movimientos} productos={productos} /> : <p className="muted">La actividad no está disponible. Reintenta la consulta.</p>}</section>
        </>}
        {(isProductList || section?.id === 'inventario') && <Inventory key={isProductList ? 'productos' : 'inventario'} productos={productos} movimientos={movimientos} loading={loading} disponible={disponible} section={isProductList ? 'productos' : 'inventario'} guardar={guardar} initialSearch={productSearch} errorMessage={error} />}
        {(isNewProduct || (isEditingProduct && selectedProduct)) && <ProductForm key={selectedProduct?.id || 'nuevo'} producto={isEditingProduct ? selectedProduct : undefined} categorias={categorias} marcas={marcas} loading={loading} guardar={guardar} onSaved={() => { preserveConfirmation.current = true; window.location.hash = '/admin/productos'; }} />}
        {productRoute && !isEditingProduct && selectedProduct && ready && <ProductDetail producto={selectedProduct} />}
        {productRoute && (!selectedProduct || !ready) && <section className="panel"><p role="status">{loading ? 'Cargando producto…' : !ready ? 'No se pudo consultar el producto. Reintenta con Actualizar.' : 'El producto no existe.'}</p><a href="#/admin/productos" className="text-link">Volver al listado</a></section>}
        {productPending && <CatalogManager key={productPending} kind={location === 'productos/categorias' ? 'categorias' : 'marcas'} records={location === 'productos/categorias' ? categorias : marcas} loading={loading} disponible={disponible} guardar={guardar} />}
        {section?.id === 'pedidos' && <AdminOrders onChanged={cargar} />}
        {pendientes && <section className="panel pending-page"><span className="large-icon"><Icon name={section.icon} /></span><span className="badge pending">Módulo pendiente de implementación</span><h2>{section.label}</h2><p>Esta sección forma parte de la evolución de Glow Beauty Colombia. Sus operaciones y datos todavía no están implementados.</p><p className="muted">Puedes continuar trabajando con los módulos de productos e inventario.</p><div className="pending-actions"><a className="button" href="#/admin/productos">Ir a productos</a><a className="button button--secondary" href="#/admin/inicio">Volver al inicio</a></div>{section.id === 'configuracion' && <p className="security-note">Esta sección requiere una sesión de administrador. La configuración adicional se implementará en una etapa posterior.</p>}</section>}
        {!section && <section className="panel pending-page"><h2>No encontramos esta sección</h2><p>Utiliza el menú para acceder a las secciones disponibles.</p><a className="button" href="#/admin/inicio">Volver al inicio</a></section>}
        <footer>Glow Beauty Colombia <span>·</span> Gestión con estilo</footer>
      </main>
    </div>
  </div>;
}
