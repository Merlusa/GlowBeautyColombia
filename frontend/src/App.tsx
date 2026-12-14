import { useEffect, useState } from 'react';
import { api, ApiError } from './api';
import AdminApp from './AdminApp';
import SellerApp from './SellerApp';
import CustomerApp from './CustomerApp';
import AccountAccess from './AccountAccess';
import type { User } from './commerceApi';
import { WHATSAPP_NUMBER } from './customerConfig';
import { Button } from './ui';

const legacyAdmin = new Set(['inicio','productos','inventario','ventas','compras','pedidos','clientes','promociones','reportes','configuracion']);
const route = () => window.location.hash.replace(/^#\/?/, '') || 'catalogo';

export default function App() {
  const [path, setPath] = useState(route);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [login, setLogin] = useState(false);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const sellerRoute = path === 'vendedor' || path.startsWith('vendedor/');
  const adminRoute = path === 'admin' || path.startsWith('admin/') || legacyAdmin.has(path.split('/')[0]);
  useEffect(() => {
    let live = true;
    api<User>('/api/auth/me').then(value => { if (live) setUser(value); }).catch(e => {
      if (live && !(e instanceof ApiError && e.status === 401)) setError('No se pudo verificar tu sesión. Puedes consultar el catálogo y volver a intentar desde Mi cuenta.');
    }).finally(() => { if (live) setLoading(false); });
    const change = () => { setPath(route()); setError(''); };
    const expired = () => { setUser(null); };
    window.addEventListener('hashchange', change);
    window.addEventListener('glow-session-expired', expired);
    return () => { live = false; window.removeEventListener('hashchange', change); window.removeEventListener('glow-session-expired', expired); };
  }, []);
  useEffect(() => {
    if (loading || (!adminRoute && !sellerRoute)) return;
    if (!user) { setLogin(true); return; }
    if (sellerRoute && (user.rol === 'vendedor' || user.rol === 'administrador')) return;
    if (user.rol === 'vendedor') { window.location.hash = '/vendedor/pedidos'; return; }
    if (user.rol !== 'administrador') { setDenied(true); window.location.hash = '/catalogo'; return; }
    if (!path.startsWith('admin/')) window.location.hash = '/admin/' + (path === 'admin' ? 'inicio' : path);
  }, [loading, adminRoute, sellerRoute, user, path]);

  async function logout() {
    await api('/api/auth/logout', 'POST');
    setUser(null); window.location.hash = '/catalogo';
  }
  function authenticated(value: User) {
    setUser(value); setLogin(false); setError('');
    window.location.hash = value.rol === 'administrador' ? '/admin/inicio' : value.rol === 'vendedor' ? '/vendedor/pedidos' : '/catalogo';
  }
  if (loading && (adminRoute || sellerRoute)) return <main className="session-bootstrap"><section className="panel"><p role="status">Verificando tu cuenta…</p></section></main>;
  if (sellerRoute && user && (user.rol === 'vendedor' || user.rol === 'administrador')) return <SellerApp user={user} onLogout={logout} />;
  if (adminRoute && user?.rol === 'administrador') return <AdminApp user={user} onLogout={logout} />;
  return <>
    <CustomerApp user={user} onUserChange={setUser} whatsappNumber={WHATSAPP_NUMBER} />
    {(error || denied) && <div className={`session-notice alert ${denied ? 'bad' : 'good'}`} role="alert"><span>{denied ? 'Tu cuenta de cliente no tiene acceso a los módulos administrativos.' : error}</span><Button variant="ghost" onClick={() => { setError(''); setDenied(false); }}>Cerrar aviso</Button></div>}
    <AccountAccess staffAccess open={login} onClose={() => { setLogin(false); window.location.hash = '/catalogo'; }} onAuthenticated={authenticated} whatsappNumber={WHATSAPP_NUMBER} />
  </>;
}
