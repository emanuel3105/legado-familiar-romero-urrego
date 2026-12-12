import { useState, useEffect } from 'react';
import { obtenerFotografias } from '../services/fotografias';
import './FamilyProfile.css';

const name = p =>
  [p.nombres, p.apellidos].filter(Boolean).join(' ');

function formatoFecha(fecha) {
  if (!fecha) return 'Por registrar';

  const partes = fecha.split('-');

  return partes.length === 3
    ? `${partes[2]}/${partes[1]}/${partes[0]}`
    : fecha;
}

export default function FamilyProfile({
  person,
  data,
  onClose,
  onNavigate
}) {

  const [tab, setTab] = useState('bio');

  const actual = data.personas.find(
    p => p.id === person.id
  ) || person;

  const [media, setMedia] = useState([]);
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [photoError, setPhotoError] = useState('');

  useEffect(() => {
    if (tab !== 'photos') return;

    let activo = true;

    setMedia([]);
    setLoadingPhotos(true);
    setPhotoError('');

    obtenerFotografias(actual.id)
      .then(fotos => {
        if (activo) setMedia(fotos);
      })
      .catch(error => {
        if (activo) {
          setPhotoError(
            error.message || 'No se pudieron cargar las fotografias.'
          );
        }
      })
      .finally(() => {
        if (activo) setLoadingPhotos(false);
      });

    return () => {
      activo = false;
    };
  }, [actual.id, tab]);

  const rama = data.ramas.find(
    r => r.id === actual.rama_id
  );

  const findPerson = id =>
    data.personas.find(p => p.id === id);

  const parents = data.relaciones
    .filter(r => r.tipo === 'parental' &&
      r.hijo_id === actual.id)
    .map(r => ({
      person: findPerson(r.progenitor_id),
      confirmed: r.confirmado
    }))
    .filter(r => r.person);

  const children = data.relaciones
    .filter(r => r.tipo === 'parental' &&
      r.progenitor_id === actual.id)
    .map(r => ({
      person: findPerson(r.hijo_id),
      confirmed: r.confirmado
    }))
    .filter(r => r.person);

  const partners = data.parejas
    .filter(r =>
      r.persona_1_id === actual.id ||
      r.persona_2_id === actual.id
    )
    .map(r => findPerson(
      r.persona_1_id === actual.id
        ? r.persona_2_id
        : r.persona_1_id
    ))
    .filter(Boolean);

  function relatives(title, items) {
    return (
      <section className="fp-relatives">

        <h3>{title} ({items.length})</h3>

        {items.length === 0 && (
          <p>Sin informacion registrada.</p>
        )}

        {items.map((item, i) => {
          const p = item.person || item;

          return (
            <button
              key={p.id + '-' + i}
              onClick={() => onNavigate(p)}
            >
              {name(p)}

              {item.confirmed === false && (
                <small>Por confirmar</small>
              )}

            </button>
          );
        })}

      </section>
    );
  }

  return (
    <div className="fp-overlay">

      <article
        className="fp-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Perfil familiar"
      >

        <button
          className="fp-close"
          onClick={onClose}
          aria-label="Cerrar perfil"
        >×</button>

        <div className="fp-header">

          {actual.fotografia_url ? (
            <img
              className="fp-portrait"
              src={actual.fotografia_url}
              alt={name(actual)}
            />
          ) : (
            <div className="fp-portrait">
              {(actual.nombres || '?')[0]}
            </div>
          )}

          <span>LEGADO FAMILIAR</span>

          <h1>{name(actual)}</h1>

          <p>Generacion {actual.generacion}</p>

          {rama && <p>{rama.nombre}</p>}

        </div>

        <div className="fp-tabs">

          {[
            ['bio', 'Biografia'],
            ['family', 'Familia'],
            ['photos', 'Fotografias']
          ].map(([id, label]) => (

            <button
              key={id}
              className={tab === id ? 'active' : ''}
              onClick={() => setTab(id)}
            >
              {label}
            </button>

          ))}

        </div>

        <div className="fp-content">

          {tab === 'bio' && (
            <>
              <h2>Historia de vida</h2>

              <div className="fp-details">

                <p>
                  <strong>Nacimiento:</strong>{' '}
                  {formatoFecha(actual.fecha_nacimiento)}
                </p>

                <p>
                  <strong>Lugar de nacimiento:</strong>{' '}
                  {actual.lugar_nacimiento || 'Por registrar'}
                </p>

                {actual.fecha_fallecimiento && (
                  <p>
                    <strong>Fallecimiento:</strong>{' '}
                    {formatoFecha(actual.fecha_fallecimiento)}
                  </p>
                )}

              </div>

              <p
                className="fp-story"
                style={{ whiteSpace: 'pre-wrap' }}
              >
                {actual.biografia ||
                  'Su historia de vida esta por documentarse.'}
              </p>

              {actual.datos_por_confirmar && (
                <p>Existen datos genealogicos por confirmar.</p>
              )}

            </>
          )}

          {tab === 'family' && (
            <>
              {relatives('Progenitores', parents)}
              {relatives('Parejas', partners)}
              {relatives('Descendientes directos', children)}
            </>
          )}

          {tab === 'photos' && (
            <>
              <h2>Album fotografico</h2>

              {loadingPhotos && (
                <p>Cargando fotografias familiares...</p>
              )}

              {photoError && (
                <p role="alert">{photoError}</p>
              )}

              <div className="fp-gallery">

                {media.map(m => (
                  <figure key={m.id}>

                    <img
                      src={m.url}
                      alt={m.descripcion || 'Fotografia familiar'}
                      loading="lazy"
                    />

                    <figcaption>
                      {m.descripcion}
                      {m.fecha_fotografia && (
                        <small style={{ display: 'block' }}>
                          {formatoFecha(m.fecha_fotografia)}
                        </small>
                      )}
                    </figcaption>

                  </figure>
                ))}

              </div>

              {!loadingPhotos && !photoError && media.length === 0 && (
                <p>Aun no hay fotografias registradas.</p>
              )}

            </>
          )}

        </div>

        <footer className="fp-footer">
          Familia Romero Urrego · Legado Familiar
        </footer>

      </article>

    </div>
  );
}

