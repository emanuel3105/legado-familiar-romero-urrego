import { buildFamilyUnits } from './familyLayout.js';

const COLORS = [
  '#48634b', '#a18c52', '#65847b',
  '#9b805c', '#87965e', '#b49a60',
  '#507a76', '#a5a078', '#748563',
  '#94735b'
];

export function buildNaturalLayout(data, branch = 'all') {
  const genealogy = buildFamilyUnits(data);
  const nodes = [];
  const unions = [];
  const links = [];
  const positions = new Map();

  const branches = [...data.ramas]
    .sort((a,b) => a.orden-b.orden)
    .filter(r => branch === 'all' || String(r.id) === String(branch));

  const visible = data.personas.filter(p =>
    branch === 'all' ||
    String(p.rama_id) === String(branch) ||
    p.generacion <= 2
  );

  const branchWidths = branches.map(rama => {
    const members = visible.filter(p =>
      String(p.rama_id) === String(rama.id) &&
      p.generacion >= 3
    );

    const counts = [3,4,5,6].map(g =>
      members.filter(p => p.generacion === g).length
    );

    return Math.max(550, Math.max(...counts) * 175);
  });

  const width = Math.max(
    1800,
    branchWidths.reduce((a,b) => a+b,0)
  );
  const height = 1800;
  const center = width / 2;

  function add(person,x,y,color) {
    if (positions.has(person.id)) return;

    const node = {
      ...person,x,y,color,
      hasParents: genealogy.parentsByChild.has(person.id)
    };

    nodes.push(node);
    positions.set(person.id,node);
  }

  const order = [
    'Aureliano','Micaela','Eugenia','NN'
  ];

  visible.filter(p => p.generacion === 1)
    .sort((a,b) => order.indexOf(a.nombres)-order.indexOf(b.nombres))
    .forEach((p,i) => {
      add(p,center+(i-1.5)*220,1640,'#77634a');
    });

  visible.filter(p => p.generacion === 2)
    .sort((a,b) => a.nombres.localeCompare(b.nombres))
    .forEach((p,i) => {
      add(p,center+(i-0.5)*240,1400,'#304535');
    });

  const sectors = [];

  branches.forEach((rama,i) => {
    const color = COLORS[(rama.orden-1)%COLORS.length];
    const members = visible.filter(p =>
      String(p.rama_id) === String(rama.id) &&
      p.generacion >= 3
    );

    const totalWidth = branchWidths.reduce((a,b)=>a+b,0);
    const offset = (width-totalWidth)/2;
    const start = branchWidths.slice(0,i)
      .reduce((a,b)=>a+b,0);

    const cx = offset + start + branchWidths[i]/2;
    const span = branchWidths[i]*0.90;

    sectors.push({...rama,x:cx,color});

    for(let generation=3;generation<=6;generation++) {
      const group = members.filter(p => p.generacion === generation);

      function parentX(p) {
        const parents = genealogy.parentsByChild.get(p.id);
        if(!parents) return cx;

        const known = [...parents.keys()]
          .map(id => positions.get(id))
          .filter(Boolean);

        return known.length
          ? known.reduce((s,p)=>s+p.x,0)/known.length
          : cx;
      }

      group.sort((a,b)=>parentX(a)-parentX(b));

      const ordered = [];
      const used = new Set();

      for(const p of group) {
        if(used.has(p.id)) continue;
        ordered.push(p);
        used.add(p.id);

        const pair = data.parejas.find(r =>
          r.persona_1_id===p.id || r.persona_2_id===p.id
        );

        if(pair) {
          const id = pair.persona_1_id===p.id
            ? pair.persona_2_id : pair.persona_1_id;

          const partner = group.find(q=>q.id===id);

          if(partner && !used.has(id)) {
            ordered.push(partner);
            used.add(id);
          }
        }
      }

      ordered.forEach((p,j)=>{
        const x = cx-span/2+span*(j+0.5)/ordered.length;
        const distance = Math.abs((cx-center)/(width/2));

        const canopy = Math.pow(distance,2)*280;

        const variation = Math.sin((j+1)*1.7)*35;

        const y = 1100-(generation-3)*290
          + canopy*((generation-3)/3)
          + variation;

        add(p,x,y,color);
      });
    }
  });

  const remaining = visible.filter(p=>!positions.has(p.id));

  remaining.forEach((p,i)=>{
    add(p,100+i*100,100,'#798665');
  });

  for(const family of genealogy.families) {
    const parents = family.parentIds
      .map(id=>positions.get(id))
      .filter(Boolean);

    const children = family.children
      .filter(c=>positions.has(c.person.id));

    if(!parents.length || !children.length) continue;

    const px = parents.reduce((s,p)=>s+p.x,0)/parents.length;
    const py = parents.reduce((s,p)=>s+p.y,0)/parents.length;

    const childNodes = children.map(c=>positions.get(c.person.id));

    const cy = childNodes.reduce((s,p)=>s+p.y,0)/childNodes.length;

    const union = {
      id:family.id,
      x:px,
      y:py+(cy-py)*0.28,
      parentIds:parents.map(p=>p.id)
    };

    unions.push(union);

    for(const p of parents) {
      links.push({
        id:union.id+'-p-'+p.id,
        source:p,target:union,
        type:'parent',
        color:p.color,
        confirmed:children.every(c=>
          c.relations.some(r=>
            r.progenitor_id===p.id && r.confirmado===true
          )
        )
      });
    }

    for(const child of children) {
      const target = positions.get(child.person.id);

      links.push({
        id:union.id+'-c-'+target.id,
        source:union,target,
        type:'descent',
        color:target.color,
        confirmed:child.confirmed
      });
    }
  }

  const couples = data.parejas
    .filter(p=>positions.has(p.persona_1_id) &&
               positions.has(p.persona_2_id))
    .filter(p=>!unions.some(u=>
      u.parentIds.includes(p.persona_1_id) &&
      u.parentIds.includes(p.persona_2_id)
    ))
    .map(p=>({
      ...p,
      source:positions.get(p.persona_1_id),
      target:positions.get(p.persona_2_id)
    }));

  return {nodes,unions,links,couples,sectors,width,height};
}


