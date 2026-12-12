import { buildFamilyUnits } from './familyLayout.js';

const COLORS = [
  '#48634b','#a18c52','#65847b',
  '#9b805c','#87965e','#b49a60',
  '#507a76','#a5a078','#748563','#94735b'
];

export function buildPhylogeneticLayout(data, branch = 'all') {

  const genealogy = buildFamilyUnits(data);

  const nodes = [];
  const unions = [];
  const links = [];
  const positions = new Map();
  const groups = [];

  const branches = [...data.ramas]
    .sort((a,b) => a.orden-b.orden)
    .filter(r => branch === 'all' || String(r.id) === String(branch));

  const visible = data.personas.filter(p =>
    branch === 'all' ||
    String(p.rama_id) === String(branch) ||
    p.generacion <= 2
  );

  const spacingX = 330;
  const spacingY = 32;

  function addPerson(person,y,color) {
    if (positions.has(person.id)) return;

    const node = {
      ...person,
      x: 100+(person.generacion-1)*spacingX,
      y,
      color,
      hasParents: genealogy.parentsByChild.has(person.id)
    };

    positions.set(person.id,node);
    nodes.push(node);
  }

  let cursor = 120;

  for (const rama of branches) {

    const color = COLORS[(rama.orden-1)%COLORS.length];

    const members = visible.filter(p =>
      p.rama_id === rama.id &&
      p.generacion >= 3
    );

    if (!members.length) continue;

    const generations = [...new Set(
      members.map(p => p.generacion)
    )].sort((a,b) => a-b);

    const maxCount = Math.max(
      ...generations.map(g =>
        members.filter(p => p.generacion === g).length
      )
    );

    const height = Math.max(100,maxCount*spacingY+45);
    const middle = cursor+height/2;

    for (const generation of generations) {

      const people = members.filter(p =>
        p.generacion === generation
      );

      function parentY(person) {
        const parents = genealogy.parentsByChild.get(person.id);
        if (!parents) return middle;

        const known = [...parents.keys()]
          .map(id => positions.get(id))
          .filter(Boolean);

        return known.length
          ? known.reduce((s,p) => s+p.y,0)/known.length
          : middle;
      }

      people.sort((a,b) => parentY(a)-parentY(b));

      const ordered = [];
      const used = new Set();

      for (const person of people) {
        if (used.has(person.id)) continue;

        ordered.push(person);
        used.add(person.id);

        const pair = data.parejas.find(p =>
          p.persona_1_id === person.id ||
          p.persona_2_id === person.id
        );

        if (!pair) continue;

        const partnerId = pair.persona_1_id === person.id
          ? pair.persona_2_id
          : pair.persona_1_id;

        const partner = people.find(p => p.id === partnerId);

        if (partner && !used.has(partner.id)) {
          ordered.push(partner);
          used.add(partner.id);
        }
      }

      ordered.forEach((person,i) => {
        addPerson(
          person,
          middle+(i-(ordered.length-1)/2)*spacingY,
          color
        );
      });
    }

    groups.push({
      id:rama.id,
      name:rama.nombre,
      order:rama.orden,
      y:cursor,
      height,
      color
    });

    cursor += height+20;
  }

  const center = cursor/2;

  for (const generation of [1,2]) {

    const people = visible.filter(p =>
      p.generacion === generation
    ).sort((a,b) => {
      const order = [
        "Aureliano",
        "Micaela",
        "Eugenia",
        "NN",
        "Ortelio",
        "Timotea"
      ];
      return order.indexOf(a.nombres) -
             order.indexOf(b.nombres);
    });

    people.forEach((person,i) => {
      addPerson(
        person,
        center+(i-(people.length-1)/2)*100,
        '#304535'
      );
    });
  }

  for (const person of visible) {
    if (!positions.has(person.id)) {
      addPerson(person,cursor,'#798665');
      cursor += spacingY;
    }
  }

  for (const family of genealogy.families) {

    const parents = family.parentIds
      .map(id => positions.get(id))
      .filter(Boolean);

    const children = family.children.filter(c =>
      positions.has(c.person.id)
    );

    if (!parents.length || !children.length) continue;

    const union = {
      id:family.id,
      x:Math.max(...parents.map(p => p.x))+220,
      y:parents.reduce((s,p) => s+p.y,0)/parents.length,
      parentIds:parents.map(p => p.id)
    };

    unions.push(union);

    for (const parent of parents) {

      links.push({
        id:union.id+'-parent-'+parent.id,
        source:parent,
        target:union,
        type:'parent-union',
        color:parent.color,
        confirmed:children.every(c =>
          c.relations.some(r =>
            r.progenitor_id === parent.id &&
            r.confirmado === true
          )
        )
      });
    }

    for (const child of children) {

      const target = positions.get(child.person.id);

      links.push({
        id:union.id+'-child-'+target.id,
        source:union,
        target,
        type:'descent',
        color:target.color,
        confirmed:child.confirmed,
        relations:child.relations
      });
    }
  }

  const couples = data.parejas
    .filter(p =>
      positions.has(p.persona_1_id) &&
      positions.has(p.persona_2_id)
    )
    .filter(p => !unions.some(u =>
      u.parentIds.includes(p.persona_1_id) &&
      u.parentIds.includes(p.persona_2_id)
    ))
    .map(p => ({
      ...p,
      source:positions.get(p.persona_1_id),
      target:positions.get(p.persona_2_id)
    }));

  return {
    nodes,
    unions,
    links,
    couples,
    groups,
    width:2050,
    height:Math.max(cursor+100,600),
    spacingX
  };
}


