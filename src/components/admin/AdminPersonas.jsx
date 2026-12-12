import { useState } from 'react';
import { actualizarPersona, crearPersona } from '../../services/personas';
import { crearPersonaConParentesco } from '../../services/parentescos';
import './AdminPersonas.css';

export default function AdminPersonas({ data, onBack, onSaved, contexto = null, onLinked }) {
  const [personas, setPersonas] = useState(data.personas);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(() => contexto ? {
    id: null,
    nombres: '',
    apellidos: '',
    generacion: contexto.generacion ?? '',
    rama_id: contexto.rama_id ?? '',
    fecha_nacimiento: '',
    fecha_fallecimiento: '',
    lugar_nacimiento: '',
    biografia: '',
    datos_por_confirmar: true
  } : null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const normalize = value =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const resultados = personas.filter(p =>
    normalize([p.nombres, p.apellidos].join(' '))
      .includes(normalize(search))
  );

  function nuevoIntegrante() {
    setForm({
      id: null,
      nombres: '',
      apellidos: '',
      generacion: '',
      rama_id: '',
      fecha_nacimiento: '',
      fecha_fallecimiento: '',
      lugar_nacimiento: '',
      biografia: '',
      datos_por_confirmar: true
    });

    setError('');
    setMessage('');
  }

  function editar(persona) {
    setForm({ ...persona });
    setError('');
    setMessage('');
  }

  function cambiar(campo, valor) {
    setForm(prev => ({ ...prev, [campo]: valor }));
  }

  async function guardar(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const esNuevo = !form.id;

      if (contexto && esNuevo) {
        const resultado = await crearPersonaConParentesco(
          form,
          contexto.referenciaId,
          contexto.tipo,
          contexto.confirmado
        );

        onLinked(resultado);
        return;
      }

      const actualizado = esNuevo
        ? await crearPersona(form)
        : await actualizarPersona(form.id, form);

      setPersonas(prev =>
        esNuevo
          ? [...prev, actualizado]
          : prev.map(p => p.id === actualizado.id ? actualizado : p)
      );

      setForm(null);
      setMessage(esNuevo
        ? 'Integrante creado correctamente.'
        : 'Integrante actualizado correctamente.');

      if (onSaved) onSaved(actualizado);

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

      <h2>{contexto
        ? 'Crear integrante vinculado'
        : 'Gestion de integrantes'}</h2>

      {contexto && (
        <p>
          Nuevo vinculo: {contexto.tipo} de {contexto.nombreReferencia}
        </p>
      )}
      <p>{personas.length} integrantes registrados</p>

      {!form && (
        <button onClick={nuevoIntegrante}>
          + Nuevo integrante
        </button>
      )}

      {message && <p className="amp-success">{message}</p>}
      {error && <p className="amp-error">{error}</p>}

      {!form ? (
        <>
          <input
            className="amp-search"
            placeholder="Buscar familiar..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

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
                </div>

                <button onClick={() => editar(p)}>
                  Editar
                </button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <form className="amp-form" onSubmit={guardar}>

          <h3>{form.id ? 'Editar integrante' : 'Nuevo integrante'}</h3>

          <label>Nombres</label>
          <input
            required
            value={form.nombres || ''}
            onChange={e => cambiar('nombres', e.target.value)}
          />

          <label>Apellidos</label>
          <input
            value={form.apellidos || ''}
            onChange={e => cambiar('apellidos', e.target.value)}
          />

          <label>Generacion</label>
          <input
  type="number"
  min="1"
  step="1"
  required
  readOnly={Boolean(form.id)}
  value={form.generacion ?? ''}
  onChange={e => cambiar('generacion', e.target.value)}
/>

          <label>Rama familiar</label>
          <select
  required
  disabled={Boolean(form.id)}
  value={form.rama_id ?? ''}
  onChange={e => cambiar('rama_id', e.target.value)}
>
  <option value="">Seleccionar rama familiar</option>
  {data.ramas.map(r => (
    <option key={r.id} value={r.id}>
      {r.nombre}
    </option>
  ))}
</select>

          <label>Fecha de nacimiento</label>
          <input
            type="date"
            value={form.fecha_nacimiento || ''}
            onChange={e =>
              cambiar('fecha_nacimiento', e.target.value)
            }
          />

          <label>Fecha de fallecimiento</label>
          <input
            type="date"
            value={form.fecha_fallecimiento || ''}
            onChange={e =>
              cambiar('fecha_fallecimiento', e.target.value)
            }
          />

          <label>Lugar de nacimiento</label>
          <input
            value={form.lugar_nacimiento || ''}
            onChange={e =>
              cambiar('lugar_nacimiento', e.target.value)
            }
          />

          <label>Biografia</label>
          <textarea
            rows="6"
            value={form.biografia || ''}
            onChange={e =>
              cambiar('biografia', e.target.value)
            }
          />

          <label className="amp-check">
            <input
              type="checkbox"
              checked={Boolean(form.datos_por_confirmar)}
              onChange={e =>
                cambiar('datos_por_confirmar', e.target.checked)
              }
            />
            Datos pendientes de confirmar
          </label>

          <div className="amp-actions">
            <button
              type="button"
              disabled={saving}
              onClick={() => contexto ? onBack() : setForm(null)}
            >
              Cancelar
            </button>

            <button type="submit" disabled={saving}>
              {saving ? 'Guardando...' : contexto ? 'Crear integrante y vincular' : 'Guardar cambios'}
            </button>
          </div>

        </form>
      )}

    </div>
  );
}


