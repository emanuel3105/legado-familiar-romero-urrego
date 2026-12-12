import { useState } from 'react';
import {
  agregarProgenitor,
  eliminarProgenitor,
  confirmarParentesco,
  agregarPareja,
  eliminarPareja
} from '../../services/parentescos';

import AdminPersonas from './AdminPersonas';
import './AdminParentescos.css';

export default function AdminParentescos({
  data,
  onBack,
  onChanged
}) {

  const [personas, setPersonas] = useState(data.personas);
  const [contextoNuevo, setContextoNuevo] = useState(null);
  const [relaciones, setRelaciones] = useState(data.relaciones);
  const [parejas, setParejas] = useState(data.parejas);

  const [seleccion, setSeleccion] = useState('');
  const [destino, setDestino] = useState('');
  const [tipo, setTipo] = useState('progenitor');
  const [confirmado, setConfirmado] = useState(true);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const nombre = p =>
    [p.nombres, p.apellidos].filter(Boolean).join(' ');

  const nombreId = id => {
    const persona = personas.find(p => p.id === id);
    return persona ? nombre(persona) : 'Desconocido';
  };

  const normalize = value =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const ordenadas = [...personas].sort((a, b) =>
    nombre(a).localeCompare(nombre(b), 'es')
  );

  const resultados = ordenadas.filter(p =>
    normalize(nombre(p)).includes(normalize(search))
  );

  const progenitores = relaciones.filter(r =>
    r.hijo_id === seleccion
  );

  const hijos = relaciones.filter(r =>
    r.progenitor_id === seleccion
  );

  const uniones = parejas.filter(p =>
    p.persona_1_id === seleccion ||
    p.persona_2_id === seleccion
  );

  function notificar(nuevasRelaciones, nuevasParejas) {
    setRelaciones(nuevasRelaciones);
    setParejas(nuevasParejas);

    if (onChanged) {
      onChanged({
        relaciones: nuevasRelaciones,
        parejas: nuevasParejas
      });
    }
  }

  async function ejecutar(accion) {
    setBusy(true);
    setError('');
    setMensaje('');

    try {
      await accion();
      setMensaje('Cambios guardados correctamente.');
    } catch (err) {
      setError(err.message || 'No se pudo guardar.');
    } finally {
      setBusy(false);
    }
  }

  async function agregar(e) {
    e.preventDefault();

    await ejecutar(async () => {

      if (tipo === 'pareja') {
        const nueva = await agregarPareja(
          seleccion,
          destino
        );

        notificar(relaciones, [...parejas, nueva]);

      } else {
        const hijoId = tipo === 'progenitor'
          ? seleccion : destino;

        const progenitorId = tipo === 'progenitor'
          ? destino : seleccion;

        const nueva = await agregarProgenitor(
          hijoId,
          progenitorId,
          confirmado
        );

        notificar([...relaciones, nueva], parejas);
      }

      setDestino('');
    });
  }

  function quitarRelacion(r) {
    if (!window.confirm(
      'Deseas desvincular este parentesco?'
    )) return;

    ejecutar(async () => {
      await eliminarProgenitor(r.id);

      notificar(
        relaciones.filter(x => x.id !== r.id),
        parejas
      );
    });
  }

  function cambiarConfirmacion(r) {
    ejecutar(async () => {
      const actualizada = await confirmarParentesco(
        r.id,
        !r.confirmado
      );

      notificar(
        relaciones.map(x =>
          x.id === r.id ? actualizada : x
        ),
        parejas
      );
    });
  }

  function quitarPareja(p) {
    if (!window.confirm(
      'Deseas desvincular esta pareja?'
    )) return;

    ejecutar(async () => {
      await eliminarPareja(p.id);

      notificar(
        relaciones,
        parejas.filter(x => x.id !== p.id)
      );
    });
  }

  function mostrarRelacion(r, personaId) {
    return (
      <div className="arp-row" key={r.id}>
        <div>
          <strong>{nombreId(personaId)}</strong>
          <small>
            {r.confirmado
              ? 'Confirmado'
              : 'Pendiente de confirmar'}
          </small>
        </div>

        <div className="arp-actions">
          <button
            disabled={busy}
            onClick={() => cambiarConfirmacion(r)}
          >
            {r.confirmado ? 'Marcar pendiente' : 'Confirmar'}
          </button>

          <button
            disabled={busy}
            className="arp-danger"
            onClick={() => quitarRelacion(r)}
          >
            Desvincular
          </button>
        </div>
      </div>
    );
  }

  function abrirNuevoIntegrante() {
    const referencia = personas.find(p => p.id === seleccion);

    if (!referencia) return;

    const generacion = Number(referencia.generacion);

    const sugerida = tipo === 'hijo'
      ? generacion + 1
      : tipo === 'progenitor'
        ? Math.max(1, generacion - 1)
        : generacion;

    setContextoNuevo({
      referenciaId: referencia.id,
      nombreReferencia: nombre(referencia),
      tipo,
      confirmado,
      generacion: sugerida,
      rama_id: referencia.rama_id
    });
  }

  function integranteVinculado(resultado) {
    const nuevasPersonas = [...personas, resultado.persona];

    const nuevasRelaciones = resultado.relacion
      ? [...relaciones, resultado.relacion]
      : relaciones;

    const nuevasParejas = resultado.pareja
      ? [...parejas, resultado.pareja]
      : parejas;

    setPersonas(nuevasPersonas);
    setRelaciones(nuevasRelaciones);
    setParejas(nuevasParejas);

    if (onChanged) {
      onChanged({
        personas: nuevasPersonas,
        relaciones: nuevasRelaciones,
        parejas: nuevasParejas
      });
    }

    setContextoNuevo(null);
    setDestino('');
    setError('');
    setMensaje('Integrante creado y vinculado correctamente.');
  }

  if (contextoNuevo) {
    return (
      <AdminPersonas
        data={{ ...data, personas }}
        contexto={contextoNuevo}
        onBack={() => setContextoNuevo(null)}
        onLinked={integranteVinculado}
      />
    );
  }

  return (
    <div className="arp-container">

      <button onClick={onBack} disabled={busy}>
        Volver al panel
      </button>

      <h2>Gestion de parentescos</h2>

      {error && <p className="arp-error">{error}</p>}
      {mensaje && <p className="arp-success">{mensaje}</p>}

      <label>Buscar integrante</label>

      <input
        placeholder="Nombre o apellido..."
        value={search}
        disabled={busy}
        onChange={e => setSearch(e.target.value)}
      />

      <select
        value={seleccion}
        disabled={busy}
        onChange={e => {
          setSeleccion(e.target.value);
          setDestino('');
          setError('');
          setMensaje('');
        }}
      >
        <option value="">Seleccionar integrante</option>

        {resultados.map(p => (
          <option key={p.id} value={p.id}>
            {nombre(p)} - Gen. {p.generacion}
          </option>
        ))}
      </select>

      {seleccion && (
        <>
          <h2>{nombreId(seleccion)}</h2>

          <section className="arp-section">
            <h3>Progenitores ({progenitores.length})</h3>

            {!progenitores.length && (
              <p>Sin progenitores registrados.</p>
            )}

            {progenitores.map(r =>
              mostrarRelacion(r, r.progenitor_id)
            )}
          </section>

          <section className="arp-section">
            <h3>Hijos ({hijos.length})</h3>

            {!hijos.length && (
              <p>Sin hijos registrados.</p>
            )}

            {hijos.map(r =>
              mostrarRelacion(r, r.hijo_id)
            )}
          </section>

          <section className="arp-section">
            <h3>Parejas ({uniones.length})</h3>

            {!uniones.length && (
              <p>Sin parejas registradas.</p>
            )}

            {uniones.map(p => (
              <div className="arp-row" key={p.id}>
                <div>
                  <strong>
                    {nombreId(
                      p.persona_1_id === seleccion
                        ? p.persona_2_id
                        : p.persona_1_id
                    )}
                  </strong>
                  <small>{p.tipo_union}</small>
                </div>

                <button
                  disabled={busy}
                  className="arp-danger"
                  onClick={() => quitarPareja(p)}
                >
                  Desvincular
                </button>
              </div>
            ))}
          </section>

          <form
            className="arp-section"
            onSubmit={agregar}
          >
            <h3>Agregar vinculo familiar</h3>

            <label>Tipo de parentesco</label>

            <select
              value={tipo}
              disabled={busy}
              onChange={e => setTipo(e.target.value)}
            >
              <option value="progenitor">Progenitor</option>
              <option value="hijo">Hijo o hija</option>
              <option value="pareja">Pareja</option>
            </select>

            <button
  type="button"
  disabled={busy}
  onClick={abrirNuevoIntegrante}
>
  + Crear nuevo integrante
</button>

<p>O vincular un integrante existente:</p>

<label>Integrante relacionado</label>

            <select
              required
              disabled={busy}
              value={destino}
              onChange={e => setDestino(e.target.value)}
            >
              <option value="">Seleccionar familiar</option>

              {ordenadas
                .filter(p => p.id !== seleccion)
                .map(p => (
                  <option key={p.id} value={p.id}>
                    {nombre(p)} - Gen. {p.generacion}
                  </option>
                ))}
            </select>

            {tipo !== 'pareja' && (
              <label className="arp-check">
                <input
                  type="checkbox"
                  checked={confirmado}
                  disabled={busy}
                  onChange={e =>
                    setConfirmado(e.target.checked)
                  }
                />
                Parentesco confirmado
              </label>
            )}

            <button type="submit" disabled={busy || !destino}>
              {busy ? 'Guardando...' : 'Agregar parentesco'}
            </button>

          </form>
        </>
      )}

    </div>
  );
}

