import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from './api';
import { Button, Icon, Modal } from './ui';
import { commerceApi, customerError, whatsappUrl, type User } from './commerceApi';

type Props = {
  open: boolean;
  staffAccess?: boolean;
  onClose: () => void;
  onAuthenticated: (user: User) => void;
  whatsappNumber?: string | null;
};

export default function AccountAccess({ open, onClose, onAuthenticated, whatsappNumber, staffAccess = false }: Props) {
  if (!open) return null;
  return <AccountForm onClose={onClose} onAuthenticated={onAuthenticated} whatsappNumber={whatsappNumber} staffAccess={staffAccess} />;
}

function AccountForm({ onClose, onAuthenticated, whatsappNumber, staffAccess = false }: Omit<Props, 'open'>) {
  const [mode, setMode] = useState<'login' | 'register' | 'recovery' | 'reset'>('login');
  const [perfil, setPerfil] = useState<'administrador' | 'vendedor'>('administrador');
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [retrySeconds, setRetrySeconds] = useState(0);
  useEffect(() => {
    if (!retryAt) return;
    const update = () => setRetrySeconds(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    update(); const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  const helpUrl = whatsappUrl(whatsappNumber, 'Hola, necesito ayuda para recuperar el acceso a mi cuenta de Glow Beauty Colombia.');
  function changeMode(next: typeof mode) { setMode(next); setError(''); setSuccess(''); setPassword(''); setConfirmation(''); setShowPassword(false); }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || retrySeconds > 0) return;
    // Browsers can autofill the DOM without notifying React. Submit the visible
    // field values rather than a potentially stale copy in component state.
    const fields = new FormData(e.currentTarget as HTMLFormElement);
    const submittedEmail = String(fields.get('username') ?? correo).trim();
    const submittedPassword = String(fields.get('password') ?? password);
    setCorreo(submittedEmail); setPassword(submittedPassword);
    setError(''); setSuccess('');
    if (mode !== 'login' && submittedPassword !== confirmation) { setError('Las contraseñas no coinciden.'); return; }
    setBusy(true);
    try {
      if (mode === 'reset') {
        await commerceApi('/api/auth/restablecer', 'POST', { token: token.trim(), password: submittedPassword });
        setMode('login'); setPassword(''); setConfirmation(''); setToken('');
        setSuccess('Contraseña actualizada. Ya puedes ingresar con tu nueva contraseña.');
      } else {
        const user = await commerceApi<User>(mode === 'register' ? '/api/auth/registro' : '/api/auth/login', 'POST', {
          ...(mode === 'register' ? { nombre: nombre.trim() } : {}), correo: submittedEmail, password: submittedPassword, ...(staffAccess && mode === 'login' ? { perfil } : {}),
        });
        onAuthenticated(user);
        onClose();
        if (user.rol === 'administrador') window.location.hash = '/admin/inicio';
        if (user.rol === 'vendedor') window.location.hash = '/vendedor/pedidos';
      }
    } catch (err) {
      setError(customerError(err));
      if (err instanceof ApiError && err.status === 429) {
        const seconds = err.retryAfter || 600;
        setRetrySeconds(seconds); setRetryAt(Date.now() + seconds * 1000);
      }
    }
    finally { setBusy(false); }
  }

  return <Modal title={mode === 'register' ? 'Crea tu cuenta' : mode === 'recovery' ? 'Recupera tu acceso' : mode === 'reset' ? 'Restablece tu contraseña' : staffAccess ? 'Acceso administrativo' : 'Accede a tu cuenta'} onClose={onClose} busy={busy}>
    <div className="customer-auth-intro"><span className="avatar"><Icon name="users" /></span><p>{mode === 'login' && staffAccess ? 'Selecciona tu perfil e ingresa con tu correo y contraseña.' : mode === 'login' ? 'Tu belleza, tus favoritos y tus pedidos en un solo lugar.' : mode === 'register' ? 'Crea una cuenta para confirmar tus pedidos y consultar su estado.' : 'Te acompañamos para recuperar tu cuenta de forma segura.'}</p></div>
    {error && <p className="alert bad" role="alert">{error}</p>}
    {success && <p className="alert good" role="status">{success}</p>}
    {retrySeconds > 0 && <p className="field-help">Acceso temporalmente bloqueado. Podrás volver a intentar en {Math.floor(retrySeconds / 60)}:{String(retrySeconds % 60).padStart(2, '0')}. Esperar evita enviar más solicitudes rechazadas.</p>}
    {mode === 'recovery' ? <div className="customer-recovery">
      <p>La recuperación automática por correo aún no está configurada. Contacta a atención para verificar tu identidad y solicitar un enlace de recuperación.</p>
      {helpUrl ? <a className="button button--secondary" href={helpUrl} target="_blank" rel="noopener noreferrer">Contactar por WhatsApp<Icon name="arrow" /></a> : <p className="muted">El número de atención está pendiente de configuración. No se ha enviado ningún correo.</p>}
      <Button variant="secondary" onClick={() => changeMode('reset')}>Ya tengo un código de recuperación</Button>
      <Button variant="ghost" onClick={() => changeMode('login')}>Volver a ingresar</Button>
    </div> : <>
      <form onSubmit={submit} aria-label={mode === 'register' ? 'Crear cuenta' : mode === 'reset' ? 'Restablecer contraseña' : 'Iniciar sesión'}>
        {mode === 'login' && staffAccess && <label>Perfil<select aria-label="Perfil" value={perfil} onChange={e => setPerfil(e.target.value as typeof perfil)} disabled={busy}><option value="administrador">Administrador</option><option value="vendedor">Vendedor</option></select></label>}
        {mode === 'register' && <label>Nombre completo<input required minLength={2} maxLength={120} autoComplete="name" value={nombre} onChange={e => setNombre(e.target.value)} /></label>}
        {mode !== 'reset' && <label>Correo electrónico<input name="username" type="email" required maxLength={254} autoComplete={mode === 'login' ? 'username' : 'email'} disabled={busy} value={correo} onChange={e => setCorreo(e.target.value)} /></label>}
        {mode === 'reset' && <label>Código de recuperación<input required minLength={32} maxLength={200} autoComplete="off" value={token} onChange={e => setToken(e.target.value)} /></label>}
        <label>{mode === 'reset' ? 'Nueva contraseña' : 'Contraseña'}<input name="password" type={showPassword ? 'text' : 'password'} required minLength={mode === 'login' ? 1 : 12} maxLength={128} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} disabled={busy} value={password} onChange={e => setPassword(e.target.value)} /></label>
        <Button className="customer-password-toggle" variant="ghost" icon="eye" aria-pressed={showPassword} disabled={busy} onClick={() => setShowPassword(value => !value)}>{showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}</Button>
        {mode !== 'login' && <><p className="field-help">Usa al menos 12 caracteres.</p><label>Confirmar contraseña<input type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} /></label></>}
        <Button type="submit" loading={busy} disabled={retrySeconds > 0}>{mode === 'register' ? 'Registrarme' : mode === 'reset' ? 'Guardar nueva contraseña' : 'Ingresar'}</Button>
      </form>
      <div className="customer-auth-footer">{mode === 'login' ? <><Button variant="ghost" onClick={() => changeMode('recovery')}>¿Olvidaste tu contraseña?</Button>{!staffAccess && <p>¿No tienes cuenta? <Button variant="ghost" onClick={() => changeMode('register')}>Crear cuenta</Button></p>}</> : <Button variant="ghost" disabled={busy} onClick={() => changeMode('login')}>Ya tengo cuenta. Ingresar</Button>}</div>
    </>}
  </Modal>;
}
