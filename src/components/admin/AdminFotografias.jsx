import { useState, useEffect } from 'react';
import {
  obtenerFotografias,
  subirFotografia,
  subirRetrato,
  actualizarFotografia,
  eliminarFotografia,
  eliminarTodasFotografias,
  eliminarRetrato
} from '../../services/fotografias';

import './AdminPersonas.css';
import './AdminFotografias.css';

export default function AdminFotografias({
  data,
  onBack,
  onSaved
}) {
  const [search, setSearch] = useState('');
  const [personaId, setPersonaId] = useState('');
  const [fotos, setFotos] = useState([]);
  const [archivo, setArchivo] = useState(null);
  const [retrato, setRetrato] = useState(null);
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha] = useState('');
  const [editando, setEditando] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [version, setVersion] = useState(0);

  const normalize = value =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const nombre = p =>
    [p.nombres, p.apellidos]
      .filter(Boolean)
      .join(' ');

  const persona = data.personas.find(
    p => p.id === personaId
  );

  const resultados = data.personas
    .filter(p =>
      normalize(nombre(p))
        .includes(normalize(search))
    )
    .sort((a, b) =>
      nombre(a).localeCompare(nombre(b), 'es')
    );

  useEffect(() => {
    let activo = true;

    setFotos([]);
    setLoading(Boolean(personaId));

    if (personaId) {
      obtenerFotografias(personaId)
        .then(resultado => {
          if (activo) setFotos(resultado);
        })
        .catch(err => {
          if (activo) setError(err.message);
        })
        .finally(() => {
          if (activo) setLoading(false);
        });
    }

    return () => {
      activo = false;
    };
  }, [personaId]);

  function seleccionarPersona(id) {
    setPersonaId(id);
    setArchivo(null);
    setRetrato(null);
    setDescripcion('');
    setFecha('');
    setEditando(null);
    setError('');
    setMessage('');
    setVersion(v => v + 1);
  }

  async function guardarRetrato(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const actualizado = await subirRetrato(
        personaId,
        retrato
      );

      if (onSaved) onSaved(actualizado);

      setRetrato(null);
      setVersion(v => v + 1);
      setMessage('Retrato actualizado correctamente.');

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function guardarFoto(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      if (editando) {
        const actualizada = await actualizarFotografia(
          editando,
          descripcion,
          fecha
        );

        setFotos(prev =>
          prev.map(f =>
            f.id === actualizada.id
              ? actualizada
              : f
          )
        );

        setMessage('Fotografia actualizada.');

      } else {
        const nueva = await subirFotografia(
          personaId,
          archivo,
          descripcion,
          fecha
        );

        setFotos(prev => [nueva, ...prev]);
        setMessage('Fotografia registrada correctamente.');
      }

      setArchivo(null);
      setDescripcion('');
      setFecha('');
      setEditando(null);
      setVersion(v => v + 1);

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function borrarFoto(foto) {
    if (saving || loading) return;

    if (!window.confirm(
      'Eliminar permanentemente esta fotografia?'
    )) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const resultado = await eliminarFotografia(foto.id);

      setFotos(prev =>
        prev.filter(f => f.id !== foto.id)
      );

      if (editando === foto.id) {
        cancelarEdicion();
      }

      setMessage('Fotografia eliminada.');

      if (resultado.advertencia) {
        setError(resultado.advertencia);
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function borrarAlbum() {
    if (saving || loading || !personaId) return;

    if (!window.confirm(
      'Eliminar todas las fotografias del album de ' +
      nombre(persona) + '? Esta accion es irreversible.'
    )) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const resultado =
        await eliminarTodasFotografias(personaId);

      setFotos(prev =>
        prev.filter(f =>
          !resultado.eliminadas.includes(f.id)
        )
      );

      cancelarEdicion();

      setMessage(
        resultado.eliminadas.length +
        ' fotografias eliminadas.'
      );

      const problemas = [
        ...resultado.errores.map(e => e.mensaje),
        ...resultado.advertencias
      ];

      if (problemas.length) {
        setError(problemas.join(' | '));
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function borrarRetrato() {
    if (saving || !personaId) return;

    if (!window.confirm(
      'Eliminar el retrato principal de ' +
      nombre(persona) + '?'
    )) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const actualizado =
        await eliminarRetrato(personaId);

      if (onSaved) onSaved(actualizado);

      setRetrato(null);
      setVersion(v => v + 1);
      setMessage('Retrato principal retirado.');

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function editarFoto(foto) {
    setEditando(foto.id);
    setDescripcion(foto.descripcion || '');
    setFecha(foto.fecha_fotografia || '');
    setArchivo(null);
    setMessage('');
    setError('');
  }

  function cancelarEdicion() {
    setEditando(null);
    setDescripcion('');
    setFecha('');
    setArchivo(null);
  }

  return (
    <div className="amp-container af-container">

      <button onClick={onBack} disabled={saving}>
        Volver al panel
      </button>

      <h2>Gestion de fotografias</h2>

      <input
        className="amp-search"
        placeholder="Buscar integrante..."
        value={search}
        disabled={saving}
        onChange={e => setSearch(e.target.value)}
      />

      <select
        value={personaId}
        disabled={saving}
        onChange={e => seleccionarPersona(e.target.value)}
      >
        <option value="">Seleccionar integrante</option>

        {resultados.map(p => (
          <option key={p.id} value={p.id}>
            {nombre(p)} - Gen. {p.generacion}
          </option>
        ))}

        {persona && !resultados.some(
          p => p.id === personaId
        ) && (
          <option value={personaId}>
            {nombre(persona)}
          </option>
        )}
      </select>

      {error && (
        <p className="amp-error">{error}</p>
      )}

      {message && (
        <p className="amp-success">{message}</p>
      )}

      {persona && (
        <>
          <h3>{nombre(persona)}</h3>

          <section className="af-section">

            <h3>Retrato principal</h3>

            <div className="af-portrait">

              {persona.fotografia_url ? (
                <img
                  src={persona.fotografia_url}
                  alt={nombre(persona)}
                />
              ) : (
                <span>
                  {(persona.nombres || '?')[0]}
                </span>
              )}

            </div>

            <form
              className="amp-form"
              onSubmit={guardarRetrato}
            >

              {persona.fotografia_url && (
                <button
                  type="button"
                  className="af-danger"
                  disabled={saving}
                  onClick={borrarRetrato}
                >
                  Eliminar retrato principal
                </button>
              )}

              <label>Seleccionar retrato</label>

              <input
                key={`retrato-${version}`}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={saving}
                required
                onChange={e =>
                  setRetrato(e.target.files[0] || null)
                }
              />

              <button
                type="submit"
                disabled={saving || !retrato}
              >
                {saving
                  ? 'Guardando...'
                  : 'Guardar retrato'}
              </button>

            </form>

          </section>

          <section className="af-section">

            <h3>
              {editando
                ? 'Editar fotografia'
                : 'Agregar fotografia al album'}
            </h3>

            <form
              className="amp-form"
              onSubmit={guardarFoto}
            >

              {!editando && (
                <>
                  <label>Archivo de imagen</label>

                  <input
                    key={`album-${version}`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={saving}
                    required
                    onChange={e =>
                      setArchivo(e.target.files[0] || null)
                    }
                  />

                  <small>
                    JPG, PNG o WebP. Maximo 5 MB.
                  </small>
                </>
              )}

              <label>Descripcion</label>

              <textarea
                rows="3"
                value={descripcion}
                disabled={saving}
                onChange={e =>
                  setDescripcion(e.target.value)
                }
              />

              <label>Fecha de la fotografia</label>

              <input
                type="date"
                value={fecha}
                disabled={saving}
                onChange={e =>
                  setFecha(e.target.value)
                }
              />

              <div className="amp-actions">

                {editando && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={cancelarEdicion}
                  >
                    Cancelar
                  </button>
                )}

                <button
                  type="submit"
                  disabled={
                    saving || (!editando && !archivo)
                  }
                >
                  {saving
                    ? 'Guardando...'
                    : 'Guardar fotografia'}
                </button>

              </div>

            </form>

          </section>

          <section className="af-section">

            <h3>Album fotografico ({fotos.length})</h3>

            {!loading && fotos.length > 0 && (
              <button
                type="button"
                className="af-danger"
                disabled={saving}
                onClick={borrarAlbum}
              >
                Eliminar todas las fotografias
              </button>
            )}

            {loading && (
              <p>Cargando fotografias...</p>
            )}

            {!loading && fotos.length === 0 && (
              <p>No hay fotografias registradas.</p>
            )}

            <div className="af-gallery">

              {fotos.map(foto => (
                <figure key={foto.id}>

                  <img
                    src={foto.url}
                    alt={foto.descripcion || 'Fotografia familiar'}
                    loading="lazy"
                  />

                  <figcaption>
                    {foto.descripcion || 'Sin descripcion'}
                  </figcaption>

                  <small>
                    {foto.fecha_fotografia || 'Fecha desconocida'}
                  </small>

                  <button
                    disabled={saving}
                    onClick={() => editarFoto(foto)}
                  >
                    Editar informacion
                  </button>

                  <button
                    type="button"
                    className="af-danger"
                    disabled={saving || loading}
                    onClick={() => borrarFoto(foto)}
                  >
                    Eliminar fotografia
                  </button>

                </figure>
              ))}

            </div>

          </section>
        </>
      )}

    </div>
  );
}


