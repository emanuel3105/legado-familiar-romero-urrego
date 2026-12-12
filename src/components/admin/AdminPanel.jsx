import { useState } from 'react';
import AdminPersonas from './AdminPersonas';
import AdminParentescos from './AdminParentescos';
import AdminRamas from './AdminRamas';
import AdminBiografias from './AdminBiografias';
import AdminFotografias from './AdminFotografias';
import './AdminPanel.css';

export default function AdminPanel({
  data,
  onClose,
  onSaved,
  onChanged,
  onRamaSaved
}) {

  const [modulo, setModulo] = useState(null);

  const disponibles = [
    'Integrantes',
    'Parentescos',
    'Ramas familiares',
    'Biografias',
    'Fotografias'
  ];

  const modulos = [
    ['Integrantes', 'Agregar y editar familiares'],
    ['Parentescos', 'Gestionar padres, hijos y parejas'],
    ['Ramas familiares', 'Organizar las ramas genealogicas'],
    ['Biografias', 'Documentar historias de vida'],
    ['Fotografias', 'Administrar retratos y albumes']
  ];

  const estadisticas = [
    ['Integrantes', data.personas.length],
    ['Relaciones', data.relaciones.length],
    ['Parejas', data.parejas.length],
    ['Ramas', data.ramas.length],
    ['Generaciones', new Set(
      data.personas.map(p => p.generacion)
    ).size]
  ];

  return (
    <div className="ap-overlay">
      <div className="ap-panel">

        <div className="ap-header">
          <div>
            <h2>Legado Familiar</h2>
            <p>Panel de administracion</p>
          </div>

          <button onClick={onClose}>Cerrar</button>
        </div>

        <div className="ap-stats">
          {estadisticas.map(([nombre, valor]) => (
            <div className="ap-stat" key={nombre}>
              <strong>{valor}</strong>
              <span>{nombre}</span>
            </div>
          ))}
        </div>

        {modulo === 'Integrantes' ? (

          <AdminPersonas
            data={data}
            onBack={() => setModulo(null)}
            onSaved={onSaved}
          />

        ) : modulo === 'Parentescos' ? (

          <AdminParentescos
            data={data}
            onBack={() => setModulo(null)}
            onChanged={onChanged}
          />

        ) : modulo === 'Biografias' ? (

          <AdminBiografias
            data={data}
            onBack={() => setModulo(null)}
            onSaved={onSaved}
          />

        ) : modulo === 'Fotografias' ? (

          <AdminFotografias
            data={data}
            onBack={() => setModulo(null)}
            onSaved={onSaved}
          />

        ) : modulo === 'Ramas familiares' ? (

          <AdminRamas
            data={data}
            onBack={() => setModulo(null)}
            onSaved={onRamaSaved}
          />

        ) : (

          <>
            <h3>Gestion familiar</h3>

            <div className="ap-modules">

              {modulos.map(([titulo, descripcion]) => (

                <button
                  className="ap-module"
                  key={titulo}
                  disabled={!disponibles.includes(titulo)}
                  onClick={() => setModulo(titulo)}
                >
                  <strong>{titulo}</strong>
                  <span>{descripcion}</span>

                  <small>
                    {disponibles.includes(titulo)
                      ? 'Disponible'
                      : 'Proximamente'}
                  </small>
                </button>

              ))}

            </div>
          </>

        )}

      </div>
    </div>
  );
}


