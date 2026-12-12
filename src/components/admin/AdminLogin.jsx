import { useState } from 'react';
import { iniciarSesion } from '../../services/auth';
import './AdminLogin.css';

export default function AdminLogin({ onClose, onSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function ingresar(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await iniciarSesion(email.trim(), password);
      setPassword('');
      onSuccess();
    } catch {
      setError('No se pudo autorizar el acceso administrativo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-overlay">
      <div className="admin-login"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-title">

        <button
          className="admin-close"
          onClick={onClose}
          disabled={loading}
          aria-label="Cerrar"
        >X</button>

        <h2 id="admin-title">Legado Familiar</h2>
        <p>FAMILIA ROMERO URREGO</p>

        <h3>Acceso administrativo</h3>

        <form onSubmit={ingresar}>

          <label htmlFor="admin-email">
            Correo electronico
          </label>

          <input
            id="admin-email"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoComplete="username"
            required
          />

          <label htmlFor="admin-password">
            Contrasena
          </label>

          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />

          {error && (
            <div className="admin-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="admin-submit"
            disabled={loading}
          >
            {loading ? 'Verificando...' : 'Ingresar'}
          </button>

        </form>

        <small>
          Acceso exclusivo del administrador.
        </small>

      </div>
    </div>
  );
}
