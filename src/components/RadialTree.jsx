import { useMemo, useState, useEffect, useRef } from 'react';
import { buildRadialLayout } from './radialLayout.js';
import './RadialTree.css';

const SIZE = 2000;
const CENTER = SIZE / 2;

const fullName = p =>
  p ? [p.nombres, p.apellidos].filter(Boolean).join(' ') : '';

function connectionPath(link) {
  const s = link.source;
  const t = link.target;

  if (link.type === 'parent-union') {
    return `M ${s.x} ${s.y} L ${t.x} ${t.y}`;
  }

  const sr = Math.hypot(s.x, s.y);
  const tr = Math.hypot(t.x, t.y);
  const sa = Math.atan2(s.x, -s.y);
  const ta = Math.atan2(t.x, -t.y);
  const middle = (sr + tr) / 2;

  return `M ${s.x} ${s.y}
    C ${Math.sin(sa)*middle} ${-Math.cos(sa)*middle},
      ${Math.sin(ta)*middle} ${-Math.cos(ta)*middle},
      ${t.x} ${t.y}`;
}

export default function RadialTree({
  data,
  branch = 'all',
  selectedId,
  focusRequest,
  onSelect
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({x:0,y:0});
  const [showNames, setShowNames] = useState(false);
  const [highlight, setHighlight] = useState(true);

  const svgRef = useRef(null);
  const dragRef = useRef(null);

  const graph = useMemo(
    () => buildRadialLayout(data, branch),
    [data, branch]
  );

  const people = useMemo(
    () => new Map(data.personas.map(p => [p.id,p])),
    [data]
  );

  const selected = people.get(selectedId) || null;

  const parental = useMemo(
    () => data.relaciones.filter(r => r.tipo === 'parental'),
    [data]
  );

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
  }, [selectedId, parental]);

  const activeLinks = useMemo(() => {
    const ids = new Set();

    for (const link of graph.links) {
      if (
        link.type !== 'descent' ||
        !lineage.has(link.target.id)
      ) continue;

      ids.add(link.id);

      for (const r of link.relations || []) {
        ids.add(
          link.source.id + '-parent-' + r.progenitor_id
        );
      }
    }

    return ids;
  }, [graph, lineage]);

  const activeUnions = new Set(
    graph.links
      .filter(l =>
        l.type === 'descent' &&
        activeLinks.has(l.id)
      )
      .map(l => l.source.id)
  );

  const dim = Boolean(selected && highlight);

  const parents = selected
    ? parental.filter(r => r.hijo_id === selected.id)
    : [];

  const children = selected
    ? parental.filter(r => r.progenitor_id === selected.id)
    : [];

  const partners = selected
    ? data.parejas
        .filter(p =>
          p.persona_1_id === selected.id ||
          p.persona_2_id === selected.id
        )
        .map(p => people.get(
          p.persona_1_id === selected.id
            ? p.persona_2_id
            : p.persona_1_id
        ))
        .filter(Boolean)
    : [];

  function resetView() {
    setZoom(1);
    setPan({x:0,y:0});
  }

  function focusPerson(id) {
    const node = graph.nodes.find(p => p.id === id);

    if (!node) return;

    const z = 2.5;

    setZoom(z);
    setPan({
      x: -node.x*z,
      y: -node.y*z
    });
  }

  function selectPerson(person, focus = false) {
    onSelect?.(person);

    if (focus) focusPerson(person.id);
  }

  useEffect(() => {
    resetView();
  }, [branch]);

  useEffect(() => {
    if (focusRequest?.id === selectedId) {
      focusPerson(selectedId);
    }
  }, [focusRequest, graph]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    function wheel(e) {
      e.preventDefault();

      setZoom(z =>
        Math.max(
          0.5,
          Math.min(8,z*Math.exp(-e.deltaY*0.0015))
        )
      );
    }

    svg.addEventListener('wheel',wheel,{passive:false});

    return () => svg.removeEventListener('wheel',wheel);
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    let previous = null;
    let moved = false;

    function point(x, y) {
      const p = svg.createSVGPoint();
      p.x = x;
      p.y = y;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    }

    function measure(touches) {
      const a = touches[0];
      const b = touches[1];

      if (!b) {
        return {
          center: point(a.clientX, a.clientY),
          distance: 0,
          count: 1
        };
      }

      return {
        center: point(
          (a.clientX + b.clientX) / 2,
          (a.clientY + b.clientY) / 2
        ),
        distance: Math.hypot(
          a.clientX - b.clientX,
          a.clientY - b.clientY
        ),
        count: 2
      };
    }

    function start(e) {
      if (!previous) moved = false;
      previous = measure(e.touches);

      if (e.touches.length >= 2) {
        moved = true;
        e.preventDefault();
      }
    }

    function move(e) {
      if (!previous || !e.touches.length) return;

      const current = measure(e.touches);

      if (current.count !== previous.count) {
        previous = current;
        return;
      }

      e.preventDefault();
      moved = true;

      const dx = current.center.x - previous.center.x;
      const dy = current.center.y - previous.center.y;

      if (current.count === 2 && previous.distance > 0) {
        const ratio = current.distance / previous.distance;

        setZoom(z => Math.max(0.5, Math.min(8, z * ratio)));
      }

      setPan(p => ({
        x: p.x + dx,
        y: p.y + dy
      }));

      previous = current;
    }

    function end(e) {
      if (moved && e.cancelable) e.preventDefault();

      previous = e.touches.length
        ? measure(e.touches)
        : null;
    }

    function cancel() {
      previous = null;
      moved = false;
    }

    svg.addEventListener('touchstart', start, {passive:false});
    svg.addEventListener('touchmove', move, {passive:false});
    svg.addEventListener('touchend', end, {passive:false});
    svg.addEventListener('touchcancel', cancel);

    return () => {
      svg.removeEventListener('touchstart', start);
      svg.removeEventListener('touchmove', move);
      svg.removeEventListener('touchend', end);
      svg.removeEventListener('touchcancel', cancel);
    };
  }, []);

  function svgPoint(e) {
    const svg = svgRef.current;
    const point = svg.createSVGPoint();

    point.x = e.clientX;
    point.y = e.clientY;

    return point.matrixTransform(
      svg.getScreenCTM().inverse()
    );
  }

  function startDrag(e) {
    if (e.pointerType === 'touch') return;
    if (
      e.button !== 0 ||
      e.target.closest('.radial-person')
    ) return;

    const p = svgPoint(e);

    dragRef.current = {
      x:p.x,
      y:p.y,
      panX:pan.x,
      panY:pan.y
    };

    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function moveDrag(e) {
    if (!dragRef.current) return;

    const p = svgPoint(e);
    const d = dragRef.current;

    setPan({
      x:d.panX+p.x-d.x,
      y:d.panY+p.y-d.y
    });
  }

  function stopDrag() {
    dragRef.current = null;
  }

  function familyButton(person, confirmed, key) {
    if (!person) return null;

    return (
      <button
        key={key}
        className="family-link"
        onClick={() => selectPerson(person,true)}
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
    <div className="radial-workspace">

      <div className="radial-toolbar">

        <button onClick={() =>
          setZoom(z => Math.min(8,z+0.25))
        }>+</button>

        <button onClick={() =>
          setZoom(z => Math.max(0.5,z-0.25))
        }>-</button>

        <button onClick={resetView}>
          Restablecer
        </button>

        <button onClick={() => setShowNames(v => !v)}>
          {showNames ? 'Ocultar nombres' : 'Nombres'}
        </button>

        <button onClick={() => setHighlight(v => !v)}>
          {highlight ? 'Linaje activo' : 'Linaje inactivo'}
        </button>

      </div>

      <svg
        ref={svgRef}
        className="radial-svg"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onLostPointerCapture={stopDrag}
      >

        <g transform={
          `translate(${CENTER+pan.x},${CENTER+pan.y}) scale(${zoom})`
        }>

          {[320,500,680,860].map(r => (
            <circle
              key={r}
              r={r}
              fill="none"
              stroke="#c6bda5"
              strokeDasharray="4 9"
              opacity="0.5"
            />
          ))}

          {graph.sectors.map(sector => {
            if (
              branch !== 'all' &&
              Number(branch) !== sector.id
            ) return null;

            const x = Math.sin(sector.middle)*940;
            const y = -Math.cos(sector.middle)*940;

            return (
              <g
                key={sector.id}
                transform={`translate(${x},${y})`}
              >
                <circle r="24" fill={sector.color}/>
                <text
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#fffaf0"
                  fontSize="20"
                >
                  {sector.orden}
                </text>
                <title>{sector.nombre}</title>
              </g>
            );
          })}

          <circle
            r="225"
            fill="#f5f0e4"
            stroke="#b49a60"
            strokeWidth="1.5"
            strokeDasharray="5 7"
          />

          {graph.couples
            .filter(pair => !graph.unions.some(u =>
              u.parentIds.length === 2 &&
              u.parentIds.includes(pair.source.id) &&
              u.parentIds.includes(pair.target.id)
            ))
            .map(pair => (
              <line
                key={pair.id}
                x1={pair.source.x}
                y1={pair.source.y}
                x2={pair.target.x}
                y2={pair.target.y}
                stroke="#a88b50"
                strokeWidth="1.5"
                strokeDasharray="3 5"
                opacity={dim ? 0.12 : 0.65}
              />
            ))}

          {graph.links.map(link => (
            <path
              key={link.id}
              d={connectionPath(link)}
              fill="none"
              stroke={
                link.type === 'descent'
                  ? link.target.color
                  : link.source.color
              }
              strokeWidth={
                dim && activeLinks.has(link.id) ? 4 : 2
              }
              strokeLinecap="round"
              strokeDasharray={
                link.confirmed ? undefined : '6 5'
              }
              opacity={
                !dim || activeLinks.has(link.id)
                  ? 0.95 : 0.12
              }
            >
              <title>
                {link.type === 'descent'
                  ? (link.relations || []).map(r =>
                      fullName(people.get(r.progenitor_id)) +
                      ': ' +
                      (r.confirmado
                        ? 'Confirmado'
                        : 'Por confirmar')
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
              r={union.parentIds.length > 1 ? 5 : 3}
              fill="#b49a60"
              stroke="#f5f0e4"
              opacity={
                !dim || activeUnions.has(union.id)
                  ? 1 : 0.15
              }
            >
              <title>Union familiar</title>
            </circle>
          ))}

          {graph.nodes.map(person => (
            <g
              key={person.id}
              className="radial-person"
              transform={`translate(${person.x},${person.y})`}
              opacity={
                !dim || lineage.has(person.id) ? 1 : 0.18
              }
              onClick={() => selectPerson(person)}
            >

              <circle
                r={person.generacion <= 3 ? 13 : 8}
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
                  selectedId === person.id ? 5 : 2.5
                }
              />

              {(person.generacion <= 2 ||
                showNames ||
                selectedId === person.id ||
                (zoom >= 2.5 &&
                  (!dim || lineage.has(person.id)))) && (
                <text
                  y="-23"
                  textAnchor="middle"
                  fontSize={
                    person.generacion === 2 ? 23 : 16
                  }
                  fontWeight="600"
                  fill="#304535"
                  stroke="#f5f0e4"
                  strokeWidth="5"
                  paintOrder="stroke"
                  pointerEvents="none"
                >
                  {person.nombres}
                </text>
              )}

              <title>{fullName(person)}</title>

            </g>
          ))}

        </g>
      </svg>

      <div className="radial-legend">
        <span>● Ascendencia registrada</span>
        <span>○ Sin progenitores registrados</span>
        <span>◆ Union familiar</span>
        <span>━━ Confirmado</span>
        <span>┄┄ Por confirmar</span>
      </div>

      {selected && (
        <div className="radial-profile">

          <div className="family-avatar">
            {(selected.nombres || '?').slice(0,1)}
          </div>

          <h3>{fullName(selected)}</h3>

          <p>Generacion: {selected.generacion}</p>

          {selected.datos_por_confirmar && (
            <p>Datos por confirmar</p>
          )}

          <h4>Progenitores ({parents.length})</h4>

          {!parents.length && (
            <small>Sin datos registrados</small>
          )}

          {parents.map(r => familyButton(
            people.get(r.progenitor_id),
            r.confirmado,
            r.id
          ))}

          <h4>Parejas ({partners.length})</h4>

          {!partners.length && (
            <small>Sin datos registrados</small>
          )}

          {partners.map(p =>
            familyButton(p,undefined,p.id)
          )}

          <h4>Hijos ({children.length})</h4>

          {!children.length && (
            <small>Sin datos registrados</small>
          )}

          {children.map(r => familyButton(
            people.get(r.hijo_id),
            r.confirmado,
            r.id
          ))}

          {!graph.nodes.some(p => p.id === selectedId) && (
            <p>Este familiar esta fuera de la rama visible.</p>
          )}

          <div className="family-actions">

            <button onClick={() =>
              focusPerson(selected.id)
            }>Centrar</button>

            <button onClick={() => onSelect?.(null)}>
              Cerrar
            </button>

          </div>
        </div>
      )}

    </div>
  );
}

