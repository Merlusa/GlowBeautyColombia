import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { moneda } from './api';
import { Button, HeaderPopover, Icon, Modal } from './ui';
import AccountAccess from './AccountAccess';
import { commerceApi, customerError, whatsappUrl, type Cart, type CatalogFilters, type CatalogProduct, type CustomerOrder, type User } from './commerceApi';
import './customer.css';
import './customer-premium.css';
import { productImage } from './productImages';

type Props = { user: User | null; onUserChange: (user: User | null) => void; whatsappNumber?: string | null };
const navigation = [
  { id: 'catalogo', label: 'Catálogo', icon: 'bag' },
  { id: 'carrito', label: 'Mi carrito', icon: 'cart' },
  { id: 'mis-pedidos', label: 'Mis pedidos', icon: 'box' },
  { id: 'mi-cuenta', label: 'Mi cuenta', icon: 'users' },
  { id: 'ayuda', label: 'Ayuda', icon: 'alert' },
];
function currentView() { return window.location.hash.replace(/^#\/?/, '').split('/')[0] || 'catalogo'; }
function newRequestKey() { return crypto.randomUUID(); }

function ProductPhoto({ product, compact = false }: { product: { nombre: string; imagen_url: string | null }; compact?: boolean }) {
  const [failed, setFailed] = useState(false);
  const image = productImage(product);
  useEffect(() => setFailed(false), [image.src]);
  return <div className={`customer-product-photo ${image.src && !failed ? 'has-image' : ''} ${compact ? 'is-compact' : ''}`}>
    {image.src && !failed ? <><img src={image.src} alt={product.nombre} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /></> : <div className="customer-photo-placeholder"><Icon name="lotus" /><span>Imagen no disponible</span></div>}
  </div>;
}

function Quantity({ value, max, disabled, name, onChange }: { value: number; max: number; disabled?: boolean; name: string; onChange: (value: number) => void }) {
  return <div className="customer-quantity"><Button variant="secondary" disabled={disabled || value <= 1} aria-label={`Disminuir cantidad de ${name}`} onClick={() => onChange(value - 1)}>−</Button><input type="number" min="1" max={Math.max(1, max)} step="1" value={value} disabled={disabled || max < 1} aria-label={`Cantidad de ${name}`} onChange={e => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= max) onChange(n); }} /><Button variant="secondary" disabled={disabled || value >= max} aria-label={`Aumentar cantidad de ${name}`} onClick={() => onChange(value + 1)}>+</Button></div>;
}

export default function CustomerApp({ user, onUserChange, whatsappNumber }: Props) {
  const [view, setView] = useState(currentView);
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [staffAccess, setStaffAccess] = useState(false);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [filters, setFilters] = useState<CatalogFilters>({ categorias: [], marcas: [] });
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [cartLoading, setCartLoading] = useState(true);
  const [catalogReady, setCatalogReady] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyProduct, setBusyProduct] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [availability, setAvailability] = useState('');
  const [sort, setSort] = useState('recent');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersReady, setOrdersReady] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [deliveryName, setDeliveryName] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [observation, setObservation] = useState('');
  const [lastOrder, setLastOrder] = useState<CustomerOrder | null>(null);
  const [accountName, setAccountName] = useState(user?.nombre || '');
  const [accountPhone, setAccountPhone] = useState(user?.telefono || '');
  const [accountAddress, setAccountAddress] = useState(user?.direccion || '');
  const [accountLoading, setAccountLoading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notice, setNotice] = useState(false);
  const menuRef = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const requestId = useRef(0);
  const cartRequestId = useRef(0);
  const orderKey = useRef(newRequestKey());
  const checkoutAfterLogin = useRef(false);
  const previousView = useRef(view);
  const whatsapp = whatsappUrl(whatsappNumber);
  const title = view === 'catalogo' ? 'Catálogo de Productos' : navigation.find(item => item.id === view)?.label || 'Página no encontrada';

  const loadCart = useCallback(async () => {
    const id = ++cartRequestId.current;
    setCartLoading(true);
    try { const next = await commerceApi<Cart>('/api/carrito'); if (id === cartRequestId.current) setCart(next); return next; }
    finally { if (id === cartRequestId.current) setCartLoading(false); }
  }, []);

  const loadCatalog = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true); setCatalogReady(false);
    try {
      const [items, options] = await Promise.all([commerceApi<CatalogProduct[]>('/api/catalogo'), commerceApi<CatalogFilters>('/api/catalogo/filtros')]);
      if (id !== requestId.current) return;
      setProducts(items); setFilters(options); setCatalogReady(true);
    } catch (err) { if (id === requestId.current) setError(customerError(err)); }
    finally { if (id === requestId.current) setLoading(false); }
  }, []);

  useEffect(() => { void loadCatalog(); }, [loadCatalog]);
  useEffect(() => {
    setCart(null);
    void loadCart().catch(err => setError(customerError(err)));
    setDeliveryName(user?.nombre || ''); setDeliveryPhone(user?.telefono || ''); setDeliveryAddress(user?.direccion || '');
    setAccountName(user?.nombre || ''); setAccountPhone(user?.telefono || ''); setAccountAddress(user?.direccion || '');
    setCurrentPassword(''); setNextPassword(''); setConfirmPassword(''); setLastOrder(null);
    setOrders([]); setOrdersReady(false);
    orderKey.current = newRequestKey();
  }, [user?.id, loadCart]);

  useEffect(() => {
    const changed = () => { setView(currentView()); setMenuOpen(false); setError(''); setSuccess(''); };
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);

  useEffect(() => {
    document.title = `${title} · Glow Beauty Colombia`;
    if (previousView.current !== view) { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); previousView.current = view; }
    if (view !== 'carrito') setCheckout(false);
  }, [view, title]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => { setMenuOpen(false); menuButton.current?.focus(); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        const links = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('a, button:not(:disabled)') || []).filter(el => el.getClientRects().length > 0);
        if (e.shiftKey && document.activeElement === links[0]) { e.preventDefault(); links[links.length - 1]?.focus(); }
        else if (!e.shiftKey && document.activeElement === links[links.length - 1]) { e.preventDefault(); links[0]?.focus(); }
      }
    };
    const breakpoint = window.matchMedia('(min-width: 1025px)');
    const resized = () => { if (breakpoint.matches) close(); };
    menuRef.current?.querySelector<HTMLElement>('a')?.focus();
    const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', key); breakpoint.addEventListener('change', resized);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', key); breakpoint.removeEventListener('change', resized); };
  }, [menuOpen]);

  useEffect(() => {
    if (view !== 'mis-pedidos' || !user || user.rol !== 'cliente') return;
    let active = true; setOrdersLoading(true); setOrdersReady(false);
    commerceApi<CustomerOrder[]>('/api/mis-pedidos').then(items => { if (active) { setOrders(items); setOrdersReady(true); } }).catch(err => { if (active) setError(customerError(err)); }).finally(() => { if (active) setOrdersLoading(false); });
    return () => { active = false; };
  }, [view, user?.id]);

  useEffect(() => {
    if (view !== 'mi-cuenta' || !user) return;
    let active = true; setAccountLoading(true);
    commerceApi<User>('/api/cuenta').then(next => { if (active) { setAccountName(next.nombre); setAccountPhone(next.telefono || ''); setAccountAddress(next.direccion || ''); onUserChange(next); } }).catch(err => { if (active) setError(customerError(err)); }).finally(() => { if (active) setAccountLoading(false); });
    return () => { active = false; };
  }, [view, user?.id]);

  const priceRangeInvalid = minPrice !== '' && maxPrice !== '' && Number(minPrice) > Number(maxPrice);
  const shown = useMemo(() => {
    const text = query.trim().toLocaleLowerCase('es');
    const result = products.filter(p => `${p.nombre} ${p.categoria} ${p.marca || ''}`.toLocaleLowerCase('es').includes(text) && (!category || p.categoria_id === Number(category)) && (!brand || p.marca_id === Number(brand)) && (minPrice === '' || Number(p.precio) >= Number(minPrice)) && (maxPrice === '' || Number(p.precio) <= Number(maxPrice)) && (!availability || (availability === 'available' ? p.stock > 0 : p.stock === 0)));
    if (sort === 'price-up') result.sort((a, b) => Number(a.precio) - Number(b.precio));
    else if (sort === 'price-down') result.sort((a, b) => Number(b.precio) - Number(a.precio));
    else if (sort === 'name') result.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    else result.sort((a, b) => b.id - a.id);
    return result;
  }, [products, query, category, brand, minPrice, maxPrice, availability, sort]);

  function resetFilters() { setQuery(''); setCategory(''); setBrand(''); setMinPrice(''); setMaxPrice(''); setAvailability(''); }
  async function changeCart(productId: number, quantity: number, message: string) {
    if (busy) return;
    setBusy(true); setBusyProduct(productId); setError(''); setSuccess('');
    try {
      await commerceApi(`/api/carrito/items/${productId}`, 'PUT', { cantidad: quantity });
      await loadCart(); setSuccess(message); setLastOrder(null);
    } catch (err) { setError(customerError(err)); void loadCart().catch(() => {}); void loadCatalog(); }
    finally { setBusy(false); setBusyProduct(null); }
  }
  async function emptyCart() {
    if (busy) return; setBusy(true); setError(''); setSuccess('');
    try { await commerceApi('/api/carrito', 'DELETE'); await loadCart(); setCheckout(false); setSuccess('Carrito vaciado.'); }
    catch (err) { setError(customerError(err)); }
    finally { setBusy(false); }
  }
  async function logout() {
    if (busy) return; setBusy(true); setError('');
    try { await commerceApi('/api/auth/logout', 'POST'); setCart(null); onUserChange(null); setCheckout(false); setLastOrder(null); await loadCart(); window.location.hash = '/catalogo'; }
    catch (err) { setError(customerError(err)); }
    finally { setBusy(false); }
  }
  function beginCheckout() {
    if (!user) { checkoutAfterLogin.current = true; setStaffAccess(false); setAuthOpen(true); return; }
    if (user.rol !== 'cliente') { setError('Confirma tus pedidos con una cuenta de cliente. Tu cuenta actual es administrativa.'); return; }
    setCheckout(true); setLastOrder(null);
  }
  async function confirmOrder(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      const order = await commerceApi<CustomerOrder>('/api/pedidos', 'POST', { nombre: deliveryName.trim(), telefono: deliveryPhone.trim(), direccion: deliveryAddress.trim(), observacion: observation.trim() || null, idempotency_key: orderKey.current });
      setLastOrder(order); setCheckout(false); setObservation(''); orderKey.current = newRequestKey();
      await loadCart();
      setSuccess(`Pedido #${order.id} registrado. Estado: ${order.estado}.`);
    } catch (err) { setError(customerError(err)); void loadCart().catch(() => {}); }
    finally { setBusy(false); }
  }
  async function saveAccount(e: FormEvent) {
    e.preventDefault(); if (busy || accountLoading) return; setBusy(true); setError(''); setSuccess('');
    try { const next = await commerceApi<User>('/api/cuenta', 'PUT', { nombre: accountName.trim(), telefono: accountPhone.trim() || null, direccion: accountAddress.trim() || null }); onUserChange(next); setSuccess('Tus datos se actualizaron correctamente.'); }
    catch (err) { setError(customerError(err)); }
    finally { setBusy(false); }
  }
  async function changePassword(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    if (nextPassword !== confirmPassword) { setError('Las contraseñas nuevas no coinciden.'); return; }
    setBusy(true); setError(''); setSuccess('');
    try { await commerceApi('/api/cuenta/password', 'PUT', { password_actual: currentPassword, password_nueva: nextPassword }); setCurrentPassword(''); setNextPassword(''); setConfirmPassword(''); setSuccess('Contraseña actualizada correctamente.'); }
    catch (err) { setError(customerError(err)); }
    finally { setBusy(false); }
  }
  const unavailableCart = cart?.items.some(item => !item.activo || item.stock < item.cantidad) || false;
  const count = cart?.cantidad_total;
  const signedOut = <section className="panel customer-access-prompt"><span className="large-icon"><Icon name="users" /></span><h2>Tu espacio en Glow Beauty</h2><p>Accede a tu cuenta para {view === 'mis-pedidos' ? 'consultar tus pedidos y su estado' : 'consultar y actualizar tus datos'}.</p><Button onClick={() => { setStaffAccess(false); setAuthOpen(true); }}>Acceder a mi cuenta</Button><a className="text-link" href="#/catalogo">Seguir explorando el catálogo</a></section>;

  return <div className="customer-shell">
    <a href="#contenido-cliente" className="skip-link" onClick={e => { e.preventDefault(); heading.current?.focus(); }}>Saltar al contenido</a>
    {menuOpen && <button className="customer-overlay" aria-label="Cerrar menú" tabIndex={-1} onClick={() => { setMenuOpen(false); menuButton.current?.focus(); }} />}
    <aside ref={menuRef} id="customer-menu" className={`customer-sidebar ${menuOpen ? 'is-open' : ''}`} role={menuOpen ? 'dialog' : undefined} aria-modal={menuOpen || undefined} aria-label="Menú de cliente">
      <a href="#/catalogo" className="brand" aria-label="Glow Beauty Colombia, catálogo"><span className="brand-mark"><Icon name="lotus" /></span><span className="brand-name">Glow Beauty</span><span className="brand-country">COLOMBIA</span></a>
      <Button className="customer-close-menu" variant="ghost" icon="close" onClick={() => { setMenuOpen(false); menuButton.current?.focus(); }}>Cerrar menú</Button>
      <p className="customer-sidebar-label">TU ESPACIO GLOW</p>
      <nav aria-label="Cliente">{navigation.map(item => <a key={item.id} href={`#/${item.id}`} aria-label={item.label} className={`customer-nav-link ${view === item.id ? 'is-active' : ''} ${item.id === 'ayuda' ? 'customer-help-link' : ''}`} aria-current={view === item.id ? 'page' : undefined}><Icon name={item.icon} /><span>{item.label}</span>{item.id === 'carrito' && count !== undefined && count > 0 && <span className="customer-cart-count">{count}</span>}</a>)}</nav>
      <div className="customer-sidebar-note"><Icon name="lotus" /><p>Un momento para ti.<small>Belleza y cuidado, a tu ritmo.</small></p></div>
    </aside>
    <div className="customer-workspace">
      <header className="customer-topbar">
        <button ref={menuButton} className="button button--ghost button--icon customer-menu-toggle" aria-label="Abrir menú de cliente" aria-controls="customer-menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}><Icon name="menu" /></button>
        <form className="customer-global-search" role="search" onSubmit={e => { e.preventDefault(); if (view !== 'catalogo') window.location.hash = '/catalogo'; }}><label htmlFor="customer-search" className="sr-only">Buscar productos</label><Icon name="search" /><input id="customer-search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar productos, marcas o categorías…" /><button className="sr-only" type="submit">Buscar en el catálogo</button></form>
        <div className="customer-header-actions">
          {whatsapp ? <a className="button button--ghost customer-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Atención por WhatsApp"><ChatIcon /><span>WhatsApp</span></a> : <Button className="customer-whatsapp" variant="ghost" onClick={() => setNotice(true)} aria-label="Atención por WhatsApp"><ChatIcon /><span>WhatsApp</span></Button>}
          <span className="header-divider" />
          <a className="button button--secondary customer-header-cart" href="#/carrito" aria-label={`Mi carrito${count !== undefined ? `, ${count} unidades` : ''}`}><Icon name="cart" /><span className="customer-header-cart-label">Mi carrito</span>{count !== undefined && count > 0 && <span key={count} className="customer-header-cart-count customer-count-update">{count}</span>}</a>
          <HeaderPopover id="customer-profile" label="Mi cuenta" className="customer-account-menu" trigger={<Icon name="users" />}>
            {user ? <><p className="eyebrow">TU CUENTA</p><h2>{user.nombre}</h2><p className="muted">{user.correo}</p><div className="context-links"><a href="#/mi-cuenta"><Icon name="users" />Mi cuenta</a>{user.rol !== 'cliente' ? <a href="#/admin/inicio"><Icon name="settings" />Acceso administrativo</a> : <a href="#/mis-pedidos"><Icon name="box" />Mis pedidos</a>}<Button variant="ghost" disabled={busy} onClick={() => void logout()}>Cerrar sesión</Button></div></> : <><p className="eyebrow">ACCESOS</p><div className="context-links"><Button variant="ghost" icon="settings" onClick={() => { setStaffAccess(true); setAuthOpen(true); }}>Acceso administrativo</Button><Button variant="ghost" icon="users" onClick={() => { setStaffAccess(false); setAuthOpen(true); }}>Ingresar como cliente</Button></div></>}
          </HeaderPopover>
        </div>
      </header>
      <main className="customer-main" id="contenido-cliente">
        <div className="customer-page-heading"><span className="customer-page-icon"><Icon name={navigation.find(item => item.id === view)?.icon || 'bag'} /></span><div><h1 ref={heading} tabIndex={-1}>{title}</h1><p>{view === 'catalogo' ? 'Descubre nuestra selección de productos de belleza y cuidado personal.' : view === 'carrito' ? 'Revisa tu selección y prepara tu próximo pedido.' : view === 'mis-pedidos' ? 'Consulta el detalle y el estado real de tus pedidos.' : view === 'mi-cuenta' ? 'Tus datos y tu acceso, en un solo lugar.' : 'Estamos aquí para acompañarte.'}</p></div></div>
        {error && <div role="alert" className="alert bad">{error}</div>}
        {success && <div role="status" className="alert good">{success}</div>}

        {view === 'catalogo' && <>
          <section className="customer-hero customer-hero--image" aria-label="Bienvenida al catálogo"><img className="customer-hero-image" src={`${import.meta.env.BASE_URL}images/catalogo/banner-cuidado-v1.webp`} width="1920" height="820" alt="Tu rutina, tu momento. El cuidado que te hace brillar. Encuentra tu próximo esencial de belleza." loading="eager" decoding="async" /><a className="button customer-hero-cta" href="#customer-products" onClick={e => { e.preventDefault(); document.getElementById('customer-products')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>Explorar productos<Icon name="arrow" /></a></section>
          <div className="customer-catalog-layout" id="customer-products">
            <section className="customer-filter-panel panel" aria-label="Filtros del catálogo"><h2><Icon name="tag" />Filtros</h2>
              <div className="customer-filter-controls">
                <label htmlFor="customer-category">Categoría<select id="customer-category" value={category} onChange={e => setCategory(e.target.value)}><option value="">Todas las categorías</option>{filters.categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
                <label htmlFor="customer-brand">Marca<select id="customer-brand" value={brand} onChange={e => setBrand(e.target.value)}><option value="">Todas las marcas</option>{filters.marcas.map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}</select></label>
                <div className="customer-price-fields"><label>Precio mínimo<input type="number" min="0" step="1" value={minPrice} onChange={e => setMinPrice(e.target.value)} placeholder="Desde" /></label><label>Precio máximo<input type="number" min="0" step="1" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} placeholder="Hasta" /></label></div>
                <label htmlFor="customer-availability">Disponibilidad<select id="customer-availability" value={availability} onChange={e => setAvailability(e.target.value)}><option value="">Todos los productos</option><option value="available">Con existencias</option><option value="soldout">Agotados</option></select></label>
                <Button variant="secondary" icon="refresh" onClick={resetFilters}>Limpiar filtros</Button>
              </div>
              {priceRangeInvalid && <p className="customer-filter-error" role="alert">El mínimo no puede superar al máximo.</p>}
            </section>
            <section className="customer-products-area" aria-label="Productos del catálogo">
              <div className="customer-catalog-toolbar"><p>{loading ? 'Consultando productos…' : catalogReady ? `${shown.length} ${shown.length === 1 ? 'producto encontrado' : 'productos encontrados'}` : 'Catálogo no disponible'}</p><div><label htmlFor="customer-sort">Ordenar por</label><select id="customer-sort" aria-label="Ordenar productos" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Más recientes</option><option value="price-up">Menor precio</option><option value="price-down">Mayor precio</option><option value="name">Nombre A–Z</option></select><div className="customer-layout-switch"><Button variant={layout === 'grid' ? 'primary' : 'ghost'} icon="layers" iconOnly aria-label="Vista de cuadrícula" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')} /><Button variant={layout === 'list' ? 'primary' : 'ghost'} icon="menu" iconOnly aria-label="Vista de lista" aria-pressed={layout === 'list'} onClick={() => setLayout('list')} /></div></div></div>
              {loading ? <div className="panel customer-empty" role="status"><span className="spinner" aria-hidden="true" /><p>Cargando el catálogo…</p></div> : !catalogReady ? <div className="panel customer-empty"><Icon name="alert" /><h2>No pudimos cargar el catálogo</h2><p>Reintenta para consultar los productos actuales.</p><Button variant="secondary" onClick={() => { setError(''); void loadCatalog(); }}>Reintentar catálogo</Button></div> : !shown.length ? <div className="panel customer-empty"><Icon name="search" /><h2>{products.length ? 'No encontramos coincidencias' : 'Estamos preparando el catálogo'}</h2><p>{products.length ? 'Prueba con otro nombre o ajusta los filtros.' : 'Los productos aparecerán aquí cuando estén disponibles.'}</p>{products.length > 0 && <Button variant="secondary" onClick={resetFilters}>Limpiar filtros</Button>}</div> : <div className={`customer-product-grid ${layout === 'list' ? 'is-list' : ''}`}>{shown.map(p => {
                const selected = quantities[p.id] || 1;
                const existing = cart?.items.find(item => item.producto_id === p.id)?.cantidad || 0;
                const remaining = Math.max(0, p.stock - existing);
                return <article className="customer-product-card" key={p.id}><ProductPhoto product={p} /><div className="customer-product-info"><span className="customer-product-category">{p.categoria}</span><h2>{p.nombre}</h2><p className="customer-product-brand">{p.marca || 'Sin marca registrada'}</p>{layout === 'list' && p.descripcion && <p className="customer-product-description">{p.descripcion}</p>}<div className="customer-product-price"><strong>{moneda(p.precio)}</strong><span className={`badge ${p.stock > 0 ? 'stock' : 'low'}`}>{p.stock > 0 ? 'En stock' : 'Agotado'}</span></div><p className="customer-stock-caption">{p.stock > 0 ? `${p.stock} unidades disponibles` : 'Sin existencias por el momento'}</p><div className="customer-product-actions"><Quantity name={p.nombre} value={Math.min(selected, Math.max(1, remaining))} max={remaining} disabled={busy || cartLoading} onChange={value => setQuantities(q => ({ ...q, [p.id]: value }))} /><Button icon="cart" disabled={busy || cartLoading || remaining < 1} loading={busyProduct === p.id} aria-label={`Agregar ${p.nombre} al carrito`} onClick={() => void changeCart(p.id, existing + Math.min(selected, remaining), `${p.nombre} agregado al carrito.`)}>Agregar al carrito</Button></div>{existing > 0 && <small key={existing} className="customer-cart-hint customer-item-update">Ya tienes {existing} en tu carrito.</small>}</div></article>;
              })}</div>}
            </section>
          </div>
        </>}

        {view === 'carrito' && <>
          {lastOrder && <section className="panel customer-order-confirmation"><span className="large-icon"><Icon name="check" /></span><div><h2>Pedido #{lastOrder.id} registrado</h2><p>Estado: <strong>{lastOrder.estado}</strong>. Puedes consultar su seguimiento en Mis pedidos.</p><p className="muted">El pedido queda sujeto a revisión y confirmación de disponibilidad. No se ha realizado ningún cobro.</p><a className="button button--secondary" href="#/mis-pedidos">Ver mis pedidos</a></div></section>}
          {cartLoading && !cart ? <div className="panel customer-empty" role="status">Consultando tu carrito…</div> : !cart ? <div className="panel customer-empty"><p>No se pudo consultar el carrito.</p><Button variant="secondary" onClick={() => void loadCart().catch(err => setError(customerError(err)))}>Reintentar carrito</Button></div> : !cart.items.length ? <section className="panel customer-empty"><span className="large-icon"><Icon name="cart" /></span><h2>Tu carrito está vacío</h2><p>Explora el catálogo y elige tus próximos esenciales.</p><a className="button" href="#/catalogo">Explorar catálogo</a></section> : <div className="customer-cart-layout">
            <section className="panel customer-cart-selection"><div className="heading"><div><p className="customer-cart-eyebrow">TU SELECCIÓN GLOW</p><h2>Productos en tu carrito</h2></div><span className="badge pending">{cart.cantidad_total} unidades</span></div><ul className="customer-cart-items">{cart.items.map(item => <li key={item.producto_id} aria-busy={busyProduct === item.producto_id}><ProductPhoto product={item} compact /><div className="customer-cart-item-info"><h3>{item.nombre}</h3><p>{item.marca || item.categoria}</p><strong>{moneda(item.precio)}</strong>{(!item.activo || item.stock < item.cantidad) && <p className="customer-filter-error">{!item.activo ? 'Este producto ya no está disponible.' : `Solo hay ${item.stock} unidades disponibles.`}</p>}</div><Quantity name={item.nombre} value={item.cantidad} max={item.stock} disabled={busy || cartLoading || !item.activo} onChange={value => void changeCart(item.producto_id, value, 'Cantidad actualizada.')} /><div className="customer-cart-line-total"><strong key={item.cantidad} className="customer-item-update">{moneda(Number(item.precio) * item.cantidad)}</strong><Button variant="ghost" icon="trash" iconOnly aria-label={`Quitar ${item.nombre} del carrito`} disabled={busy} onClick={() => void changeCart(item.producto_id, 0, `${item.nombre} retirado del carrito.`)} /></div></li>)}</ul><div className="customer-cart-bottom"><a className="text-link" href="#/catalogo">← Seguir comprando</a><Button variant="ghost" icon="trash" disabled={busy} onClick={() => void emptyCart()}>Vaciar carrito</Button></div></section>
            <div className="customer-checkout-column"><section className="panel customer-summary"><span className="customer-summary-icon" aria-hidden="true"><Icon name="bag" /></span><p className="customer-cart-eyebrow">UN MOMENTO PARA TI</p><h2>Resumen del pedido</h2><dl><div><dt>Productos ({cart.cantidad_total})</dt><dd>{moneda(cart.total)}</dd></div><div><dt>Envío</dt><dd>Por coordinar</dd></div><div className="customer-summary-total"><dt>Total de productos</dt><dd key={cart.total} className="customer-item-update">{moneda(cart.total)}</dd></div></dl><p className="muted">El costo y las condiciones de envío se coordinarán al confirmar tu pedido.</p>{unavailableCart && <p className="alert bad">Ajusta o retira los productos sin disponibilidad antes de continuar.</p>}<Button icon="arrow" disabled={busy || cartLoading || unavailableCart} onClick={beginCheckout}>Continuar con el pedido</Button>{!user && <p className="customer-checkout-note">Puedes preparar tu carrito sin cuenta. Para confirmar el pedido necesitas ingresar.</p>}</section>
              {checkout && user?.rol === 'cliente' && <section className="panel customer-delivery"><h2>Datos de entrega</h2><form onSubmit={confirmOrder} aria-label="Confirmar pedido"><label>Nombre de quien recibe<input required minLength={2} maxLength={120} autoComplete="name" value={deliveryName} onChange={e => setDeliveryName(e.target.value)} /></label><label>Teléfono de contacto<input type="tel" required minLength={7} maxLength={30} autoComplete="tel" value={deliveryPhone} onChange={e => setDeliveryPhone(e.target.value)} /></label><label>Dirección de entrega<textarea required minLength={5} maxLength={500} rows={3} autoComplete="street-address" value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} /></label><label>Observaciones (opcional)<textarea maxLength={1000} rows={2} value={observation} onChange={e => setObservation(e.target.value)} /></label><p className="muted">Se registrará un pedido pendiente de confirmación. No hay pago en línea en esta etapa.</p><Button type="submit" icon="check" loading={busy} disabled={cartLoading || unavailableCart}>Confirmar pedido</Button><Button variant="ghost" disabled={busy} onClick={() => setCheckout(false)}>Cancelar confirmación</Button></form></section>}
            </div>
          </div>}
        </>}

        {view === 'mis-pedidos' && (!user ? signedOut : user.rol !== 'cliente' ? <section className="panel customer-empty"><p>Tu cuenta tiene acceso al panel de administración.</p><a className="button" href="#/admin/inicio">Ir a mi panel</a></section> : ordersLoading ? <section className="panel customer-empty" role="status">Consultando tus pedidos…</section> : !ordersReady ? <section className="panel customer-empty"><p>No se pudieron consultar tus pedidos. Vuelve a esta sección para reintentar.</p><a className="button button--secondary" href="#/catalogo">Volver al catálogo</a></section> : !orders.length ? <section className="panel customer-empty"><span className="large-icon"><Icon name="box" /></span><h2>Aún no tienes pedidos</h2><p>Cuando confirmes un pedido, podrás consultar su estado aquí.</p><a className="button" href="#/catalogo">Explorar catálogo</a></section> : <div className="customer-orders">{orders.map(order => <article className="panel customer-order-card" key={order.id}><div className="heading"><div><h2>Pedido #{order.id}</h2><p className="muted">{new Date(order.fecha).toLocaleString('es-CO')}</p></div><span className={`badge ${order.estado === 'Confirmado' ? 'stock' : 'pending'}`}>{order.estado}</span></div><ul>{order.items.map((item, index) => <li key={`${item.producto_id}-${index}`}><span><b>{item.nombre}</b><small>{item.cantidad} × {moneda(item.precio)}</small></span><strong>{moneda(Number(item.precio) * item.cantidad)}</strong></li>)}</ul><div className="customer-order-total"><span>Total de productos</span><strong>{moneda(order.total)}</strong></div><details><summary>Datos de entrega</summary><p>{order.nombre}<br />{order.telefono}<br />{order.direccion}</p>{order.observacion && <p>{order.observacion}</p>}</details></article>)}</div>)}

        {view === 'mi-cuenta' && (!user ? signedOut : <div className="customer-account-grid"><section className="panel"><div className="heading"><h2><Icon name="users" />Datos de mi cuenta</h2><span className="badge pending">{user.rol === 'administrador' ? 'Administrador' : user.rol !== 'cliente' ? 'Vendedor' : 'Cliente'}</span></div><p className="muted">{user.correo}</p>{accountLoading && <p role="status">Consultando tus datos…</p>}<form onSubmit={saveAccount} aria-label="Datos de mi cuenta"><label>Nombre completo<input required minLength={2} maxLength={120} autoComplete="name" disabled={accountLoading || busy} value={accountName} onChange={e => setAccountName(e.target.value)} /></label><label>Teléfono<input type="tel" maxLength={30} autoComplete="tel" disabled={accountLoading || busy} value={accountPhone} onChange={e => setAccountPhone(e.target.value)} /></label><label>Dirección<textarea maxLength={500} rows={3} autoComplete="street-address" disabled={accountLoading || busy} value={accountAddress} onChange={e => setAccountAddress(e.target.value)} /></label><div className="form-actions"><Button type="submit" loading={busy} disabled={accountLoading}>Guardar datos</Button></div></form><Button className="customer-logout" variant="ghost" disabled={busy} onClick={() => void logout()}>Cerrar sesión</Button>{user.rol !== 'cliente' && <a className="text-link" href="#/admin/inicio">Ir a mi panel administrativo</a>}</section><section className="panel"><h2>Seguridad de tu cuenta</h2><p className="muted">Cambia tu contraseña verificando la contraseña actual.</p><form onSubmit={changePassword} aria-label="Cambiar contraseña"><label>Contraseña actual<input type="password" required maxLength={128} autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} /></label><label>Nueva contraseña<input type="password" minLength={12} maxLength={128} required autoComplete="new-password" value={nextPassword} onChange={e => setNextPassword(e.target.value)} /></label><label>Confirmar nueva contraseña<input type="password" minLength={12} maxLength={128} required autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} /></label><p className="field-help">Mínimo 12 caracteres.</p><Button type="submit" variant="secondary" loading={busy}>Cambiar contraseña</Button></form></section></div>)}

        {view === 'ayuda' && <section className="panel customer-help-panel"><span className="large-icon"><ChatIcon /></span><h2>Hablemos de tu próximo esencial</h2><p>Recibe orientación sobre productos, disponibilidad y seguimiento de pedidos.</p>{whatsapp ? <a className="button" href={whatsapp} target="_blank" rel="noopener noreferrer"><ChatIcon />Atención por WhatsApp</a> : <p className="alert good">La línea de WhatsApp está pendiente de configuración. Se activará cuando se confirme el número de atención.</p>}<p className="muted">Tu pedido se registra como pendiente y no representa un pago realizado. Puedes seguir su estado desde Mis pedidos.</p><a className="text-link" href="#/catalogo">Volver al catálogo</a></section>}
        {!navigation.some(item => item.id === view) && <section className="panel customer-empty"><h2>No encontramos esta página</h2><a className="button" href="#/catalogo">Volver al catálogo</a></section>}
        <footer>Glow Beauty Colombia <span>·</span> Un momento para ti</footer>
      </main>
    </div>
    <AccountAccess open={authOpen} staffAccess={staffAccess} whatsappNumber={whatsappNumber} onClose={() => { setAuthOpen(false); checkoutAfterLogin.current = false; }} onAuthenticated={next => { onUserChange(next); if (checkoutAfterLogin.current && next.rol === 'cliente') setCheckout(true); checkoutAfterLogin.current = false; void loadCart().catch(err => setError(customerError(err))); }} />
    {notice && <Modal title="Atención por WhatsApp" onClose={() => setNotice(false)}><p>La línea de atención está pendiente de configuración. No queremos dirigirte a un número que no corresponda a Glow Beauty Colombia.</p><div className="modal-actions"><Button variant="secondary" onClick={() => setNotice(false)}>Entendido</Button></div></Modal>}
  </div>;
}

function ChatIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a9 9 0 0 1-13.4 7.9L3 21l1.6-4.6A9 9 0 1 1 21 11.5Z" /><path d="M8 7c-.8 1.5.5 4 2 5.5s4 2.8 5.5 2l1-1.5-2.5-1.5-1 1c-1.5-.6-2.9-2-3.5-3.5l1-1L9 6.5 8 7Z" /></svg>;
}
