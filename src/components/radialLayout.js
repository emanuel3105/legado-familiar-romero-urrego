import { buildFamilyUnits } from './familyLayout.js';

const TAU = 2 * Math.PI;

const COLORS = [
  '#48634b', '#a18c52', '#65847b',
  '#9b805c', '#87965e', '#b49a60',
  '#507a76', '#a5a078', '#748563',
  '#94735b'
];

export function buildRadialLayout(data, branch = 'all') {

  const genealogy = buildFamilyUnits(data);

  const branches = [...data.ramas]
    .sort((a, b) => a.orden - b.orden);

  const nodes = [];
  const unions = [];
  const links = [];
  const positions = new Map();

  const visible = data.personas.filter(p =>
    branch === 'all' ||
    p.rama_id === Number(branch) ||
    p.generacion <= 2
  );

  const visibleIds = new Set(
    visible.map(p => p.id)
  );

  function point(angle, radius) {
    return {
      angle,
      radius,
      x: Math.sin(angle) * radius,
      y: -Math.cos(angle) * radius
    };
  }

  function addPerson(person, angle, radius, color) {

    if (positions.has(person.id)) return;

    const node = {
      ...person,
      ...point(angle, radius),
      color,
      hasParents:
        genealogy.parentsByChild.has(person.id)
    };

    nodes.push(node);
    positions.set(person.id, node);
  }

  // Allocate independent angular sectors.

  const weights = branches.map(rama =>
    Math.max(
      4,
      visible.filter(p =>
        p.rama_id === rama.id
      ).length
    )
  );

  const totalWeight = weights.reduce(
    (a, b) => a + b, 0
  );

  let cursor = 0;

  const sectors = branches.map((rama, i) => {

    const width = TAU * weights[i] / totalWeight;

    const sector = {
      ...rama,
      start: cursor,
      end: cursor + width,
      middle: cursor + width / 2,
      color: COLORS[i % COLORS.length]
    };

    cursor += width;

    return sector;
  });

  // Fixed positions for the central ancestors.

  const centralPositions = {
    '116008b1-cf77-46d0-94ae-4d74c34392dd': [-145, -105],
    'f994e993-d7e8-4c4c-927a-430385f7e60b': [-55, -105],
    '1106bc92-2342-4e3c-9cc0-90331bcde50c': [55, -105],
    '66f6ed87-45b3-47d0-b7fe-4375e6db5576': [145, -105],
    '7721b761-29e3-45e6-a14c-b529492ae414': [-100, 35],
    'f864e0d4-48c2-4e6c-8a1b-2809b14af55a': [100, 35]
  };

  for (const person of visible.filter(p => p.generacion <= 2)) {

    const coords = centralPositions[person.id];

    if (!coords) continue;

    const [x, y] = coords;

    addPerson(
      person,
      Math.atan2(x, -y),
      Math.hypot(x, y),
      '#304535'
    );
  }


  // Position people inside their own branch.

  for (const sector of sectors) {

    const members = visible.filter(
      p => p.rama_id === sector.id &&
           p.generacion >= 3
    );

    const margin =
      (sector.end - sector.start) * 0.07;

    const left = sector.start + margin;
    const right = sector.end - margin;

    const generations = [...new Set(
      members.map(p => p.generacion)
    )].sort((a, b) => a - b);

    for (const generation of generations) {

      const group = members.filter(
        p => p.generacion === generation
      );

      function parentAngle(person) {

        const parents =
          genealogy.parentsByChild.get(person.id);

        if (!parents) return sector.middle;

        const known = [...parents.keys()]
          .map(id => positions.get(id))
          .filter(p => p && p.generacion >= 3);

        if (!known.length) return sector.middle;

        return known.reduce(
          (sum, p) => sum + p.angle, 0
        ) / known.length;
      }

      group.sort(
        (a, b) => parentAngle(a) - parentAngle(b)
      );

      // Keep registered partners adjacent.

      const ordered = [];
      const used = new Set();

      for (const person of group) {

        if (used.has(person.id)) continue;

        ordered.push(person);
        used.add(person.id);

        const pair = data.parejas.find(p =>
          p.persona_1_id === person.id ||
          p.persona_2_id === person.id
        );

        if (!pair) continue;

        const partnerId =
          pair.persona_1_id === person.id
            ? pair.persona_2_id
            : pair.persona_1_id;

        const partner = group.find(
          p => p.id === partnerId
        );

        if (partner && !used.has(partner.id)) {
          ordered.push(partner);
          used.add(partner.id);
        }
      }

      ordered.forEach((person, i) => {

        const angle = left +
          (right - left) *
          (i + 0.5) / ordered.length;

        const radius =
          320 + (generation - 3) * 180;

        addPerson(
          person,
          angle,
          radius,
          sector.color
        );
      });
    }
  }

  // Preserve individuals outside defined sectors.

  const remaining = visible.filter(
    p => !positions.has(p.id)
  );

  remaining.forEach((person, i) => {
    addPerson(
      person,
      TAU * (i + 0.5) / remaining.length,
      320 + Math.max(0, person.generacion - 3) * 180,
      '#798665'
    );
  });

  // Build family junctions using real parent IDs.

  for (const family of genealogy.families) {

    const parents = family.parentIds
      .map(id => positions.get(id))
      .filter(Boolean);

    const children = family.children.filter(c =>
      visibleIds.has(c.person.id) &&
      positions.has(c.person.id)
    );

    if (!parents.length || !children.length) {
      continue;
    }

    const parentX = parents.reduce(
      (sum, p) => sum + p.x, 0
    ) / parents.length;

    const parentY = parents.reduce(
      (sum, p) => sum + p.y, 0
    ) / parents.length;

    const childNodes = children.map(
      c => positions.get(c.person.id)
    );

    const childX = childNodes.reduce(
      (sum, p) => sum + p.x, 0
    ) / childNodes.length;

    const childY = childNodes.reduce(
      (sum, p) => sum + p.y, 0
    ) / childNodes.length;

    const isCentralFamily =
      family.parentIds.includes(
        '7721b761-29e3-45e6-a14c-b529492ae414'
      ) &&
      family.parentIds.includes(
        'f864e0d4-48c2-4e6c-8a1b-2809b14af55a'
      );

    const fraction = isCentralFamily ? 0 : 0.30;

    const x = parentX +
      (childX - parentX) * fraction;

    const y = parentY +
      (childY - parentY) * fraction;

    const union = {
      id: family.id,
      x,
      y,
      parentIds: parents.map(p => p.id),
      confirmed: family.confirmed,
      color: '#b49a60'
    };

    unions.push(union);

    for (const parent of parents) {

      links.push({
        id: union.id + '-parent-' + parent.id,
        source: parent,
        target: union,
        type: 'parent-union',
        confirmed: children.some(c =>
          c.relations.some(r =>
            r.progenitor_id === parent.id &&
            r.confirmado === true
          )
        )
      });
    }

    for (const child of children) {

      links.push({
        id: union.id + '-child-' + child.person.id,
        source: union,
        target: positions.get(child.person.id),
        type: 'descent',
        confirmed: child.confirmed,
        relations: child.relations
      });
    }
  }

  // Couples are not ancestry relationships.

  const couples = data.parejas
    .filter(p =>
      positions.has(p.persona_1_id) &&
      positions.has(p.persona_2_id)
    )
    .map(p => ({
      ...p,
      source: positions.get(p.persona_1_id),
      target: positions.get(p.persona_2_id),
      type: 'couple'
    }));

  return {
    nodes,
    unions,
    links,
    couples,
    sectors
  };
}




