import { useTouchZoom } from './useTouchZoom.js';
import { useMemo, useState, useRef, useEffect } from 'react';
import { buildPhylogeneticLayout } from './phylogeneticLayout.js';
import './PhylogeneticTree.css';

const fullName = p =>
  p ? [p.nombres,p.apellidos].filter(Boolean).join(' ') : '';

function pathFor(link) {
  const s = link.source;
  const t = link.target;

  if (link.type === 'parent-union') {
    return `M ${s.x} ${s.y} H ${t.x} V ${t.y}`;
  }

  const mid = (s.x+t.x)/2;

  return `M ${s.x} ${s.y} H ${mid} V ${t.y} H ${t.x}`;
}

export default function PhylogeneticTree({
  data,
  branch = 'all',
  selectedId,
  focusRequest,
  onSelect
}) {

  const graph = useMemo(
    () => buildPhylogeneticLayout(data,branch),
    [data,branch]
  );

  const [zoom,setZoom] = useState(1);
  const [highlight,setHighlight] = useState(true);
  const [showNames,setShowNames] = useState(true);

  const scrollRef = useRef(null);
  const dragRef = useRef(null);
  useTouchZoom(scrollRef, zoom, setZoom);

  const people = useMemo(
    () => new Map(data.personas.map(p => [p.id,p])),
    [data]
  );

  const parental = useMemo(
    () => data.relaciones.filter(r => r.tipo === 'parental'),
    [data]
  );

  const selected = people.get(selectedId);

  const lineage = useMemo(() => {

    const ids = new Set();

    function visit(id) {
      if (ids.has(id)) return;

      ids.add(id);

      parental
        .filter(r => r.hijo_id === id)
        .forEach(r => visit(r.progenitor_id));
    }

    if (selectedId) visit(selectedId);

    return ids;

  },[selectedId,parental]);

  const activeLinks = useMemo(() => {

    const ids = new Set();

    for (const link of graph.links) {

      if (
        link.type !== 'descent' ||
        !lineage.has(link.target.id)
      ) continue;

      ids.add(link.id);

      for (const r of link.relations || []) {
        ids.add(link.source.id+'-parent-'+r.progenitor_id);
      }
    }

    return ids;

  },[graph,lineage]);

  const activeUnions = new Set(
    graph.links
      .filter(l =>
        l.type === 'descent' &&
        activeLinks.has(l.id)
      )
      .map(l => l.source.id)
  );

  const dim = Boolean(selected && highlight);

  const parents = parental.filter(r =>
    r.hijo_id === selectedId
  );

  const children = parental.filter(r =>
    r.progenitor_id === selectedId
  );

  const partners = data.parejas
    .filter(p =>
      p.persona_1_id === selectedId ||
      p.persona_2_id === selectedId
    )
    .map(p => people.get(
      p.persona_1_id === selectedId
        ? p.persona_2_id
        : p.persona_1_id
    ))
    .filter(Boolean);

  function focusPerson(id) {

    const node = graph.nodes.find(p => p.id === id);
    const area = scrollRef.current;

    if (!node || !area) return;

    area.scrollTo({
      left:Math.max(0,node.x*zoom-area.clientWidth/2),
      top:Math.max(0,node.y*zoom-area.clientHeight/2),
      behavior:'smooth'
    });
  }

  function resetView() {
    setZoom(1);

    scrollRef.current?.scrollTo({
      left:0,
      top:0
    });
  }

  function fitView() {
    const area = scrollRef.current;

    if (!area) return;

    setZoom(Math.min(1.5, area.clientWidth / graph.width));

    area.scrollTo({left:0,top:0});
  }

  useEffect(() => {
    const frame = requestAnimationFrame(fitView);
    return () => cancelAnimationFrame(frame);
  },[branch,graph]);

  useEffect(() => {
    if (focusRequest?.id === selectedId) {
      focusPerson(selectedId);
    }
  },[focusRequest,graph,selectedId]);

  useEffect(() => {
    const area = scrollRef.current;

    if (!area) return;

    function wheel(e) {
      if (!e.ctrlKey) return;

      e.preventDefault();

      setZoom(z => Math.max(
        0.05,
        Math.min(3,z*Math.exp(-e.deltaY*0.002))
      ));
    }

    area.addEventListener('wheel',wheel,{passive:false});

    return () => area.removeEventListener('wheel',wheel);
  },[]);

  function startDrag(e) {
    if (e.pointerType === 'touch') return;

    if (
      e.button !== 0 ||
      e.target.closest('.phylo-person')
    ) return;

    const area = scrollRef.current;

    dragRef.current = {
      x:e.clientX,
      y:e.clientY,
      left:area.scrollLeft,
      top:area.scrollTop
    };

    area.setPointerCapture(e.pointerId);
  }

  function moveDrag(e) {

    if (!dragRef.current) return;

    const d = dragRef.current;
    const area = scrollRef.current;

    area.scrollLeft = d.left+d.x-e.clientX;
    area.scrollTop = d.top+d.y-e.clientY;
  }

  function stopDrag() {
    dragRef.current = null;
  }

  function familyButton(person,confirmed,key) {

    if (!person) return null;

    return (
      <button
        key={key}
        className="phylo-family-link"
        onClick={() => {
          onSelect?.(person);
          focusPerson(person.id);
        }}
      >
        {fullName(person)}
        {confirmed !== undefined && (
          <small>
            {confirmed ? 'Confirmado' : 'Por confirmar'}
          </small>
        )}
      </button>
    );
  }

  return (
    <div className="phylo-workspace">

      <div className="phylo-toolbar">

        <button onClick={() =>
          setZoom(z => Math.min(3,z*1.25))
        }>+</button>

        <button onClick={() =>
          setZoom(z => Math.max(0.05,z/1.25))
        }>-</button>

        <button onClick={fitView}>Vista completa</button>

        <button onClick={resetView}>Restablecer</button>

        <button onClick={() => setShowNames(v => !v)}>
          {showNames ? 'Ocultar nombres' : 'Nombres'}
        </button>

        <button onClick={() => setHighlight(v => !v)}>
          {highlight ? 'Linaje activo' : 'Linaje inactivo'}
        </button>

      </div>

      <div
        className="phylo-scroll"
        ref={scrollRef}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onLostPointerCapture={stopDrag}
      >

        <svg
          width={graph.width*zoom}
          height={graph.height*zoom}
          viewBox={`0 0 ${graph.width} ${graph.height}`}
          className="phylo-svg"
        >

          {[1,2,3,4,5,6].map(g => (
            <g key={g}>

              <line
                x1={100+(g-1)*graph.spacingX}
                x2={100+(g-1)*graph.spacingX}
                y1="75"
                y2={graph.height-40}
                stroke="#d9cfb9"
                strokeDasharray="4 8"
              />

              <text
                x={100+(g-1)*graph.spacingX}
                y="45"
                fontSize="19"
                fontWeight="600"
                fill="#304535"
              >
                Generacion {g}
              </text>

            </g>
          ))}

          {graph.groups.map(group => (
            <g key={group.id}>

              <rect
                x="700"
                y={group.y}
                width={graph.width-730}
                height={group.height}
                rx="12"
                fill={group.color}
                opacity="0.025"
              />

              <text
                x="720"
                y={group.y+23}
                fill={group.color}
                fontSize="17"
                fontWeight="600"
              >
                {group.order}. {group.name}
              </text>

            </g>
          ))}

          {graph.couples.map(pair => (
            <line
              key={pair.id}
              x1={pair.source.x}
              y1={pair.source.y}
              x2={pair.target.x}
              y2={pair.target.y}
              stroke="#a88b50"
              strokeDasharray="3 5"
              opacity={dim ? 0.12 : 0.65}
            />
          ))}

          {graph.links.map(link => (
            <path
              key={link.id}
              d={pathFor(link)}
              fill="none"
              stroke={link.color}
              strokeWidth={
                dim && activeLinks.has(link.id) ? 3.5 : 1.6
              }
              strokeLinejoin="round"
              strokeDasharray={
                link.confirmed ? undefined : '6 5'
              }
              opacity={
                !dim || activeLinks.has(link.id) ? 0.9 : 0.09
              }
            >
              <title>
                {link.type === 'descent'
                  ? (link.relations || []).map(r =>
                      fullName(people.get(r.progenitor_id)) +
                      ': ' +
                      (r.confirmado ? 'Confirmado' : 'Por confirmar')
                    ).join(' | ')
                  : (link.confirmed
                    ? 'Relacion registrada'
                    : 'Por confirmar')}
              </title>
            </path>
          ))}

          {graph.unions.map(union => (
            <circle
              key={union.id}
              cx={union.x}
              cy={union.y}
              r="4.5"
              fill="#b49a60"
              opacity={
                !dim || activeUnions.has(union.id) ? 1 : 0.1
              }
            >
              <title>Union familiar</title>
            </circle>
          ))}

          {graph.nodes.map(person => (
            <g
              key={person.id}
              className="phylo-person"
              transform={`translate(${person.x},${person.y})`}
              opacity={
                !dim || lineage.has(person.id) ? 1 : 0.13
              }
              onClick={() => onSelect?.(person)}
            >

              <circle
                r={person.generacion <= 3 ? 9 : 6}
                fill={
                  person.hasParents
                    ? person.color
                    : '#f5f0e4'
                }
                stroke={
                  selectedId === person.id
                    ? '#b49a60'
                    : person.color
                }
                strokeWidth={
                  selectedId === person.id ? 4 : 2
                }
              />

              {(showNames || selectedId === person.id) && (
                <text
                  x="12"
                  y="-9"
                  fontSize="17"
                  fontWeight={
                    person.generacion <= 3 ? 600 : 400
                  }
                  fill="#304535"
                  stroke="#f5f0e4"
                  strokeWidth="4"
                  paintOrder="stroke"
                >
                  {fullName(person)}
                </text>
              )}

              <title>{fullName(person)}</title>

            </g>
          ))}

        </svg>

      </div>

      <div className="phylo-legend">
        ● Ascendencia registrada
        &nbsp; | &nbsp;
        ○ Sin progenitores registrados
        &nbsp; | &nbsp;
        ◆ Union familiar
        &nbsp; | &nbsp;
        ┄┄ Por confirmar
      </div>

      {selected && (
        <div className="phylo-profile">

          <div className="phylo-avatar">
            {(selected.nombres || '?').slice(0,1)}
          </div>

          <h3>{fullName(selected)}</h3>
          <p>Generacion: {selected.generacion}</p>

          {selected.datos_por_confirmar && (
            <p>Datos por confirmar</p>
          )}

          <h4>Progenitores ({parents.length})</h4>

          {!parents.length && <small>Sin datos registrados</small>}

          {parents.map(r => familyButton(
            people.get(r.progenitor_id),
            r.confirmado,
            r.id
          ))}

          <h4>Parejas ({partners.length})</h4>

          {!partners.length && <small>Sin datos registrados</small>}

          {partners.map(p => familyButton(p,undefined,p.id))}

          <h4>Hijos ({children.length})</h4>

          {!children.length && <small>Sin datos registrados</small>}

          {children.map(r => familyButton(
            people.get(r.hijo_id),
            r.confirmado,
            r.id
          ))}

          {!graph.nodes.some(p => p.id === selectedId) && (
            <p>Familiar fuera de la rama visible.</p>
          )}

          <div className="phylo-actions">

            <button onClick={() =>
              focusPerson(selectedId)
            }>Centrar</button>

            <button onClick={() =>
              onSelect?.(null)
            }>Cerrar</button>

          </div>

        </div>
      )}

    </div>
  );
}



