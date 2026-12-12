import InstallApp from './components/InstallApp.jsx';
import FamilyUnion from './components/FamilyUnion';
import AdminPanel from './components/admin/AdminPanel';
import AdminLogin from './components/admin/AdminLogin';
import { verificarAdministrador, cerrarSesion } from './services/auth';

import FamilyProfile from './components/FamilyProfile';
import NaturalTree from './components/NaturalTree';
import { useEffect, useState, useMemo } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  useReactFlow
} from '@xyflow/react';

import '@xyflow/react/dist/style.css';
import './App.css';
import RadialTree from './components/RadialTree';
import PhylogeneticTree from './components/PhylogeneticTree';
import { obtenerGenealogia } from './services/genealogia';
import { buildTraditionalLayout } from './components/traditionalLayout.js';

const name = p =>
  [p.nombres,p.apellidos].filter(Boolean).join(' ');

const normalize = s =>
  s.normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'')
    .toLowerCase();

function Person({data:p}) {
  return (
    <div className={'person g'+p.generacion}>

      <Handle id="top-in" type="target" position={Position.Top}/>
      <Handle id="top-out" type="source" position={Position.Top}/>
      <Handle id="bottom-out" type="source" position={Position.Bottom}/>
      <Handle id="bottom-in" type="target" position={Position.Bottom}/>

      <Handle id="left" type="source" position={Position.Left}/>
      <Handle id="right" type="source" position={Position.Right}/>

      <Handle id="left-in" type="target" position={Position.Left}/>
      <Handle id="right-in" type="target" position={Position.Right}/>

      <div className="portrait">
          {p.fotografia_url && (
            <img
              key={p.fotografia_url}
              className="tree-portrait-image"
              src={p.fotografia_url}
              alt={name(p)}
              loading="lazy"
              onError={e => {
                e.currentTarget.style.display = 'none';
              }}
            />
          )}
        {(p.nombres || '?').slice(0,1)}
      </div>

      <div className="personname">{name(p)}</div>

      {p.datos_por_confirmar && (
        <small>Por confirmar</small>
      )}
    </div>
  );
}

const types = {person:Person, union:FamilyUnion};

function Tree({ data, onPersonSaved, onRelationsChanged, onRamaSaved }) {
  const [adminOpen, setAdminOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    verificarAdministrador()
      .then(setIsAdmin)
      .catch(() => setIsAdmin(false));
  }, []);

  async function salirAdmin() {
    try {
      await cerrarSesion();
      setPanelOpen(false);
      setIsAdmin(false);
    } catch {
      alert('No se pudo cerrar la sesion.');
    }
  }
  const [branch,setBranch] = useState('all');
  const [branchesOpen,setBranchesOpen] = useState(false);
  const [view,setView] = useState('classic');
  const [search,setSearch] = useState('');
  const [selected,setSelected] = useState(null);
  const [profileOpen,setProfileOpen] = useState(false);
  const [focusRequest,setFocusRequest] = useState(null);

  const flow = useReactFlow();

  const {nodes,edges} = useMemo(
    () => buildTraditionalLayout(data,branch),
    [data,branch]
  );

  useEffect(() => {
    if (view !== 'classic') return;

    const timer = setTimeout(() => {
      flow.fitView({padding:0.15,duration:500});
    },200);

    return () => clearTimeout(timer);
  },[branch,view,flow]);

  const matches = search.trim()
    ? data.personas.filter(p =>
        normalize(name(p)).includes(
          normalize(search.trim())
        )
      )
    : [];

  function changeBranch(id) {
    setBranchesOpen(false);
    setBranch(id);
    setSelected(null);
    setFocusRequest(null);
  }

  function searchPerson(person) {
    setBranchesOpen(false);
    setSearch('');
    setSelected(person);

    if (
      branch !== 'all' &&
      person.generacion > 2 &&
      String(person.rama_id) !== branch
    ) {
      setBranch('all');
    }

    setFocusRequest({
      id:person.id,
      token:Date.now()
    });
  }

  useEffect(() => {
    if (view !== 'classic' || !focusRequest) return;

    const node = nodes.find(n =>
      n.data.id === focusRequest.id
    );

    if (!node) return;

    const timer = setTimeout(() => {
      flow.setCenter(
        node.position.x+86,
        node.position.y+65,
        {zoom:1.2,duration:500}
      );
    },300);

    return () => clearTimeout(timer);
  },[focusRequest,nodes,view,flow]);

  return (
    <div className="legacy">

      <header>
        <div>
          <h1>Legado Familiar</h1>
          <span>FAMILIA ROMERO URREGO</span>
        </div>

        <div>
          {data.personas.length} integrantes
          {' | '}
          {new Set(data.personas.map(p =>
            p.generacion
          )).size} generaciones
        </div>
        <div className="admin-header-actions">
    <InstallApp />
    {isAdmin ? (
      <>
        <span>Administrador activo</span>
<button onClick={() => setPanelOpen(true)}>
  Panel de administracion
</button>
        <button onClick={salirAdmin}>
          Cerrar sesion
        </button>
      </>
    ) : (
      <button onClick={() => setAdminOpen(true)}>
        Administracion
      </button>
    )}
  </div>
</header>

{isAdmin && panelOpen && (
  <AdminPanel
    data={data}
    onClose={() => setPanelOpen(false)}
    onChanged={onRelationsChanged}
    onRamaSaved={onRamaSaved}
    onSaved={persona => {
      onPersonSaved(persona);
      setSelected(prev =>
        prev?.id === persona.id ? persona : prev
      );
    }}
  />
)}

{adminOpen && (
  <AdminLogin
    onClose={() => setAdminOpen(false)}
    onSuccess={() => {
      setIsAdmin(true);
      setAdminOpen(false);
    }}
  />
)}

      <nav className="view-selector">

        <button
          className={view === 'classic' ? 'active' : ''}
          onClick={() => setView('classic')}
        >Clásico</button>

        <button
          className={view === 'radial' ? 'active' : ''}
          onClick={() => setView('radial')}
        >Radial</button>

        <button
          className={view === 'phylogenetic' ? 'active' : ''}
          onClick={() => setView('phylogenetic')}
        >Filogenético</button>
        <button
  className={view === 'natural' ? 'active' : ''}
  onClick={() => setView('natural')}
>
  Natural
</button>

      </nav>

      <div className="workspace">

        <aside>
          <h2>Explorar familia</h2>

          <input
            placeholder="Buscar familiar..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          {matches.map(p => (
            <button
              key={p.id}
              onClick={() => searchPerson(p)}
            >
              {name(p)}
            </button>
          ))}

                    <button
            type="button"
            className="mobile-branches-toggle"
            aria-expanded={branchesOpen}
            aria-controls="family-branches"
            onClick={() => setBranchesOpen(v => !v)}
          >
            {branchesOpen ? 'Cerrar ramas' : 'Ramas familiares'}
            {branchesOpen ? ' ▲' : ' ▼'}
          </button>

          <div
            id="family-branches"
            className={'family-branches' + (branchesOpen ? ' is-open' : '')}
          >
          <h3>Ramas familiares</h3>

          <button
            className={branch === 'all' ? 'active' : ''}
            onClick={() => changeBranch('all')}
          >Árbol completo</button>

          {[...data.ramas]
            .sort((a,b) => a.orden-b.orden)
            .map(r => (
              <button
                key={r.id}
                className={
                  String(r.id) === branch ? 'active' : ''
                }
                onClick={() => changeBranch(String(r.id))}
              >
                {r.orden}. {r.nombre}
              </button>
            ))}

          </div>
          {selected && (
            <section>
              <h3>{name(selected)}</h3>

<button
  className="fp-open-button"
  onClick={() => setProfileOpen(true)}
>
  Ver perfil familiar
</button>
              <p>Generacion {selected.generacion}</p>

              {selected.datos_por_confirmar && (
                <p>Informacion pendiente de confirmar</p>
              )}
            </section>
          )}

        </aside>

        <main>
  {view === 'natural' ? (
    <NaturalTree
      data={data}
      branch={branch}
      onSelect={setSelected}
    />
  ) : (
    <>
          {view === 'radial' ? (
            <RadialTree
              data={data}
              branch={branch}
              selectedId={selected?.id}
              focusRequest={focusRequest}
              onSelect={setSelected}
            />
          ) : view === 'phylogenetic' ? (
            <PhylogeneticTree
              data={data}
              branch={branch}
              selectedId={selected?.id}
              focusRequest={focusRequest}
              onSelect={setSelected}
            />
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={types}
              onNodeClick={(_,n) => {
      if (n.type === "person") setSelected(n.data);
    }}
              fitView
              minZoom={0.02}
              maxZoom={4}
              zoomOnPinch={true}
              panOnDrag={true}
              zoomOnScroll={true}
              zoomOnDoubleClick={true}
              nodesDraggable={false}
              nodesConnectable={false}
            >
              <Background color="#d9cfb9" gap={24}/>
              <Controls/>
              <MiniMap
                pannable
                zoomable
                nodeColor="#798665"
              />
            </ReactFlow>
          )}
            </>
  )}
</main>

{profileOpen && selected && (
  <FamilyProfile
    key={selected.id}
    person={selected}
    data={data}
    onClose={() => setProfileOpen(false)}
    onNavigate={searchPerson}
  />
)}

      </div>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let activo = true;

    obtenerGenealogia()
      .then(resultado => {
        if (activo) setData(resultado);
      })
      .catch(err => {
        if (activo) setError(err.message);
      });

    return () => {
      activo = false;
    };
  }, []);

  if (error) {
    return (
      <div style={{padding:40}}>
        <h2>Error de conexion</h2>
        <p>{error}</p>
        <button onClick={() => window.location.reload()}>
          Reintentar
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{padding:40,textAlign:'center'}}>
        <h1>Legado Familiar</h1>
        <p>Cargando nuestra historia familiar...</p>
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <Tree
  data={data}
  onRamaSaved={rama => {
    setData(prev => ({
      ...prev,
      ramas: prev.ramas.some(r => r.id === rama.id)
        ? prev.ramas.map(r => r.id === rama.id ? rama : r)
        : [...prev.ramas, rama]
    }));
  }}
  onRelationsChanged={cambios => {
    setData(prev => ({
      ...prev,
      personas: cambios.personas ?? prev.personas,
      relaciones: cambios.relaciones,
      parejas: cambios.parejas
    }));
  }}
  onPersonSaved={persona => {
    setData(prev => ({
      ...prev,
      personas: prev.personas.some(p => p.id === persona.id)
  ? prev.personas.map(p =>
      p.id === persona.id ? persona : p
    )
  : [...prev.personas, persona]
    }));
  }}
/>
    </ReactFlowProvider>
  );
}















