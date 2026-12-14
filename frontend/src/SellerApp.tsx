import './seller.css';
import AdminOrders from './AdminOrders';
import { Button, Icon } from './ui';
import type { User } from './commerceApi';

export default function SellerApp({ user, onLogout }: { user: User; onLogout: () => Promise<void> }) {
  return <main className="seller-workspace">
    <header className="panel seller-header"><a className="brand" href="#/catalogo">Glow Beauty <small>COLOMBIA</small></a><div><span>{user.nombre} · {user.rol === 'vendedor' ? 'Vendedor' : 'Administrador'}</span><a className="button button--secondary" href="#/catalogo"><Icon name="bag" />Ver catálogo</a><Button variant="ghost" onClick={() => void onLogout()}>Cerrar sesión</Button></div></header>
    <section className="page-header"><h1>Gestión de pedidos</h1><p>Consulta los pedidos y confirma las existencias para su preparación.</p></section>
    <AdminOrders onChanged={async () => {}} />
  </main>;
}
