import { useTouchZoom } from './useTouchZoom.js';
import { useMemo,useState,useRef,useEffect } from 'react';
import { buildNaturalLayout } from './naturalLayout.js';
import './NaturalTree.css';

const name = p =>
  [p.nombres,p.apellidos].filter(Boolean).join(' ');

function curve(s,t) {
  const middle = (s.y+t.y)/2;
  return `M ${s.x} ${s.y}
          C ${s.x} ${middle},
            ${t.x} ${middle},
            ${t.x} ${t.y}`;
}

export default function NaturalTree({
  data,branch='all',onSelect
}) {
  const area = useRef(null);

  const [zoom,setZoom] = useState(0.5);
  useTouchZoom(area, zoom, setZoom);
  const [selected,setSelected] = useState(null);
  const [names,setNames] = useState(true);
  const [lineage,setLineage] = useState(true);

  const graph = useMemo(
    ()=>buildNaturalLayout(data,branch),
    [data,branch]
  );

  function fit() {
    if(!area.current) return;

    setZoom(Math.min(
      Math.max(0.65, area.current.clientWidth/graph.width),
      Math.max(0.65, area.current.clientHeight/graph.height)
    ));
  }

  useEffect(()=>{
    setSelected(null);
    const frame = requestAnimationFrame(fit);
    return ()=>cancelAnimationFrame(frame);
  },[graph]);

  const active = useMemo(()=>{
    if(!selected || !lineage) return null;

    const ids = new Set([selected.id]);
    const queue = [selected.id];

    while(queue.length) {
      const id = queue.pop();

      for(const r of data.relaciones) {
        if(r.tipo!=='parental' || r.hijo_id!==id) continue;

        if(!ids.has(r.progenitor_id)) {
          ids.add(r.progenitor_id);
          queue.push(r.progenitor_id);
        }
      }
    }

    for(const u of graph.unions) {
      if(graph.links.some(l=>
        l.source.id===u.id && ids.has(l.target.id)
      )) ids.add(u.id);
    }

    return ids;
  },[selected,lineage,data,graph]);

  function select(p) {
    setSelected(p);
    onSelect?.(p);
  }

  const relatives = selected
    ? data.relaciones.filter(r=>
        r.tipo==='parental' && r.hijo_id===selected.id
      )
    : [];

  return (
    <div className="natural-workspace">

      <div className="natural-toolbar">
        <button onClick={()=>setZoom(z=>Math.min(3,z*1.25))}>+</button>
        <button onClick={()=>setZoom(z=>Math.max(0.05,z/1.25))}>-</button>
        <button onClick={fit}>Vista completa</button>
        <button onClick={()=>{setSelected(null);fit();}}>
          Restablecer
        </button>
        <button onClick={()=>setNames(v=>!v)}>
          {names?'Ocultar nombres':'Mostrar nombres'}
        </button>
        <button onClick={()=>setLineage(v=>!v)}>
          {lineage?'Linaje activo':'Linaje inactivo'}
        </button>
      </div>

      <div className="natural-scroll" ref={area}>

        <svg
          className="natural-svg"
          width={graph.width*zoom}
          height={graph.height*zoom}
          viewBox={`0 0 ${graph.width} ${graph.height}`}
        >

          {graph.sectors.map(s=>(
            <text key={s.id}
              x={s.x} y={100}
              textAnchor="middle"
              fontSize="24"
              fill={s.color}
              fontWeight="bold">
              {s.orden}. {s.nombre}
            </text>
          ))}

          {graph.couples.map(p=>(
            <line key={p.id}
              x1={p.source.x} y1={p.source.y}
              x2={p.target.x} y2={p.target.y}
              stroke="#b49a60"
              strokeWidth="3"
              strokeDasharray="4 7"
              opacity={active?0.15:0.7}
            />
          ))}

          {graph.links.map(l=>(
            <path key={l.id}
              d={curve(l.source,l.target)}
              fill="none"
              stroke={l.color}
              strokeWidth={
                l.type==='parent'?5:
                l.target.generacion<=3?13:
                l.target.generacion===4?7:3
              }
              strokeLinecap="round"
              strokeDasharray={l.confirmed?undefined:'8 7'}
              opacity={!active ||
                (active.has(l.source.id) &&
                 active.has(l.target.id))?0.9:0.08}
            />
          ))}

          {graph.unions.map(u=>(
            <circle key={u.id}
              cx={u.x} cy={u.y} r="6"
              fill="#b49a60"
              opacity={!active||active.has(u.id)?1:0.08}
            />
          ))}

          {graph.nodes.map(p=>(
            <g key={p.id}
              transform={`translate(${p.x},${p.y})`}
              opacity={!active||active.has(p.id)?1:0.12}
              className="natural-person"
              onClick={()=>select(p)}>

              {p.generacion>=4?(
                <ellipse
                  rx="13" ry="22"
                  transform={`rotate(${p.x < graph.width/2 ? -35 : 35})`}
                  fill={p.hasParents?p.color:'#f5f0e4'}
                  stroke={p.color}
                  strokeWidth={selected?.id===p.id?5:2}
                />
              ):(
                <circle r="15"
                  fill={p.hasParents?p.color:'#f5f0e4'}
                  stroke={p.color}
                  strokeWidth={selected?.id===p.id?5:3}
                />
              )}

              {(names||p.generacion<=2)&&(
                <text y="-23"
                  textAnchor="middle"
                  fontSize={p.generacion<=2?28:20}
                  fill="#304535"
                  stroke="#f5f0e4"
                  strokeWidth="4"
                  paintOrder="stroke">
                  {p.nombres}
                </text>
              )}

              <title>{name(p)}</title>
            </g>
          ))}

        </svg>
      </div>

      <div className="natural-legend">
        Hoja: integrante | Dorado: union familiar |
        Linea discontinua: parentesco por confirmar
      </div>

      {selected&&(
        <section className="natural-profile">
          <h2>{name(selected)}</h2>
          <p>Generacion: {selected.generacion}</p>
          <h3>Progenitores ({relatives.length})</h3>

          {relatives.map(r=>{
            const p=data.personas.find(
              p=>p.id===r.progenitor_id
            );

            return p&&(
              <button key={r.id} onClick={()=>select(p)}>
                {name(p)}
                <small>
                  {r.confirmado?'Confirmado':'Por confirmar'}
                </small>
              </button>
            );
          })}

          {!relatives.length&&<p>Sin progenitores registrados</p>}

          <button onClick={()=>setSelected(null)}>Cerrar</button>
        </section>
      )}

    </div>
  );
}



