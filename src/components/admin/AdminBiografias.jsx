import { useState } from 'react';
import { actualizarPersona } from '../../services/personas';
import './AdminPersonas.css';

export default function AdminBiografias({
  data,
  onBack,
  onSaved
}) {
  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const normalize = value =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const tieneBiografia = p =>
    Boolean(p.biografia?.trim());

  const documentados = data.personas.filter(
    tieneBiografia
  ).length;

  const pendientes =
    data.personas.length - documentados;

  const resultados = data.personas
    .filter(p =>
      normalize([p.nombres, p.apellidos].join(' '))
        .includes(normalize(search))
    )
    .filter(p => {
      if (filtro === 'documentados')
        return tieneBiografia(p);

      if (filtro === 'pendientes')
        return !tieneBiografia(p);

      return true;
    })
    .sort((a, b) =>
      a.nombres.localeCompare(b.nombres, 'es')
    );

  function editar(persona) {
    setForm({ ...persona });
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
      const actualizado = await actualizarPersona(
        form.id,
        form
      );

      if (onSaved) onSaved(actualizado);

      setForm(null);
      setMensaje('Biografia guardada correctamente.');

    } catch (err) {
      setError(
        err.message || 'No se pudo guardar la biografia.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="amp-container">

      <button onClick={onBack} disabled={saving}>
        Volver al panel
      </button>

      <h2>Gestion de biografias familiares</h2>

      <div className="ap-stats">

        <div className="ap-stat">
          <strong>{data.personas.length}</strong>
          <span>Integrantes</span>
        </div>

        <div className="ap-stat">
          <strong>{documentados}</strong>
          <span>Biografias registradas</span>
        </div>

        <div className="ap-stat">
          <strong>{pendientes}</strong>
          <span>Pendientes</span>
        </div>

      </div>

      {mensaje && (
        <p className="amp-success">{mensaje}</p>
      )}

      {error && (
        <p className="amp-error">{error}</p>
      )}

      {!form ? (
        <>
          <input
            className="amp-search"
            placeholder="Buscar familiar..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <select
            className="amp-search"
            value={filtro}
            onChange={e => setFiltro(e.target.value)}
          >
            <option value="todos">
              Todos los integrantes
            </option>

            <option value="documentados">
              Con biografia
            </option>

            <option value="pendientes">
              Sin biografia
            </option>
          </select>

          <div className="amp-list">

            {resultados.map(p => (
              <div className="amp-row" key={p.id}>

                <div>
                  <strong>
                    {p.nombres} {p.apellidos}
                  </strong>

                  <small>
                    Generacion {p.generacion}
                  </small>

                  <small>
                    {tieneBiografia(p)
                      ? 'Biografia registrada'
                      : 'Pendiente de documentar'}
                  </small>
                </div>

                <button onClick={() => editar(p)}>
                  {tieneBiografia(p)
                    ? 'Editar biografia'
                    : 'Redactar biografia'}
                </button>

              </div>
            ))}

            {resultados.length === 0 && (
              <p>No se encontraron integrantes.</p>
            )}

          </div>
        </>
      ) : (

        <form className="amp-form" onSubmit={guardar}>

          <h3>
            {form.nombres} {form.apellidos}
          </h3>

          <label>Fecha de nacimiento</label>

          <input
            type="date"
            disabled={saving}
            value={form.fecha_nacimiento || ''}
            onChange={e =>
              cambiar('fecha_nacimiento', e.target.value)
            }
          />

          <label>Fecha de fallecimiento</label>

          <input
            type="date"
            disabled={saving}
            value={form.fecha_fallecimiento || ''}
            onChange={e =>
              cambiar('fecha_fallecimiento', e.target.value)
            }
          />

          <label>Lugar de nacimiento</label>

          <input
            disabled={saving}
            value={form.lugar_nacimiento || ''}
            onChange={e =>
              cambiar('lugar_nacimiento', e.target.value)
            }
          />

          <label>Historia de vida</label>

          <textarea
            rows="16"
            disabled={saving}
            placeholder="Escribe aqui su historia de vida, trayectoria, acontecimientos importantes y legado familiar..."
            value={form.biografia || ''}
            onChange={e =>
              cambiar('biografia', e.target.value)
            }
          />

          <small>
            {(form.biografia || '').length} caracteres
          </small>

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
                : 'Guardar biografia'}
            </button>

          </div>

        </form>
      )}

    </div>
  );
}
