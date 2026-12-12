import { useState } from 'react';
import { crearRama, actualizarRama } from '../../services/ramas';
import './AdminPersonas.css';

export default function AdminRamas({ data, onBack, onSaved }) {
  const [ramas, setRamas] = useState(data.ramas);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const ordenadas = [...ramas].sort(
    (a, b) => (a.orden ?? 0) - (b.orden ?? 0)
  );

  function contarIntegrantes(id) {
    return data.personas.filter(
      p => p.rama_id === id
    ).length;
  }

  function nuevaRama() {
    setForm({
      id: null,
      nombre: '',
      descripcion: '',
      orden: Math.max(
        0,
        ...ramas.map(r => Number(r.orden) || 0)
      ) + 1
    });

    setError('');
    setMensaje('');
  }

  function editar(rama) {
    setForm({ ...rama });
    setError('');
    setMensaje('');
  }

  function cambiar(campo, valor) {
    setForm(prev => ({
      ...prev,
      [campo]: valor
    }));
  }

  async function guardar(e) {
    e.preventDefault();

    setSaving(true);
    setError('');
    setMensaje('');

    try {
      const esNueva = form.id == null;

      const guardada = esNueva
        ? await crearRama(form)
        : await actualizarRama(form.id, form);

      setRamas(prev =>
        esNueva
          ? [...prev, guardada]
          : prev.map(r =>
              r.id === guardada.id ? guardada : r
            )
      );

      if (onSaved) onSaved(guardada);

      setForm(null);

      setMensaje(
        esNueva
          ? 'Rama familiar creada correctamente.'
          : 'Rama familiar actualizada correctamente.'
      );

    } catch (err) {
      setError(err.message || 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="amp-container">

      <button onClick={onBack} disabled={saving}>
        Volver al panel
      </button>

      <h2>Gestion de ramas familiares</h2>

      <p>{ramas.length} ramas registradas</p>

      {mensaje && (
        <p className="amp-success">{mensaje}</p>
      )}

      {error && (
        <p className="amp-error">{error}</p>
      )}

      {!form ? (
        <>
          <button onClick={nuevaRama}>
            + Nueva rama familiar
          </button>

          <div className="amp-list">

            {ordenadas.map(rama => (
              <div className="amp-row" key={rama.id}>

                <div>
                  <strong>
                    {rama.orden}. {rama.nombre}
                  </strong>

                  <small>
                    {rama.descripcion || 'Sin descripcion'}
                  </small>

                  <small>
                    {contarIntegrantes(rama.id)}
                    {' integrantes'}
                  </small>
                </div>

                <button onClick={() => editar(rama)}>
                  Editar
                </button>

              </div>
            ))}

          </div>
        </>
      ) : (

        <form className="amp-form" onSubmit={guardar}>

          <h3>
            {form.id == null
              ? 'Nueva rama familiar'
              : 'Editar rama familiar'}
          </h3>

          <label>Nombre de la rama</label>

          <input
            required
            disabled={saving}
            value={form.nombre || ''}
            onChange={e =>
              cambiar('nombre', e.target.value)
            }
          />

          <label>Descripcion</label>

          <textarea
            rows="4"
            disabled={saving}
            value={form.descripcion || ''}
            onChange={e =>
              cambiar('descripcion', e.target.value)
            }
          />

          <label>Orden de visualizacion</label>

          <input
            type="number"
            min="1"
            step="1"
            required
            disabled={saving}
            value={form.orden ?? ''}
            onChange={e =>
              cambiar('orden', e.target.value)
            }
          />

          <div className="amp-actions">

            <button
              type="button"
              disabled={saving}
              onClick={() => setForm(null)}
            >
              Cancelar
            </button>

            <button type="submit" disabled={saving}>
              {saving
                ? 'Guardando...'
                : 'Guardar rama familiar'}
            </button>

          </div>

        </form>
      )}

    </div>
  );
}
