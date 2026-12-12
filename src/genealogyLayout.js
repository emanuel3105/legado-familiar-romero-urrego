const WIDTH = 172;
const HEIGHT = 130;
const GAP = 28;
const GROUP_GAP = 42;
const ROW_GAP = 85;
const GENERATION_GAP = 150;
const MAX_COLUMNS = 12;

export function genealogyLayout(data, branch = 'all') {
  const people = data.personas.filter(p =>
    branch === 'all' ||
    p.rama_id === Number(branch) ||
    p.generacion <= 2
  );

  const ids = new Set(people.map(p => p.id));

  const relations = data.relaciones.filter(r =>
    ids.has(r.progenitor_id) &&
    ids.has(r.hijo_id)
  );

  const couples = data.parejas.filter(r =>
    ids.has(r.persona_1_id) &&
    ids.has(r.persona_2_id)
  );

  const positions = new Map();
  const nodes = [];
  const edges = [];

  const branchOrder = new Map(
    data.ramas.map(r => [r.id, r.orden])
  );

  const generations = [...new Set(
    people.map(p => p.generacion)
  )].sort((a, b) => a - b);

  const maxWidth =
    MAX_COLUMNS * (WIDTH + GAP);

  let currentY = 0;

  for (const generation of generations) {
    const members = people.filter(
      p => p.generacion === generation
    );

    function parentCenter(p) {
      const parents = relations
        .filter(r => r.hijo_id === p.id)
        .map(r => positions.get(r.progenitor_id))
        .filter(Boolean);

      if (!parents.length) return null;

      return parents.reduce(
        (sum, pos) => sum + pos.x, 0
      ) / parents.length;
    }

    const used = new Set();
    const groups = [];

    for (const person of members) {
      if (used.has(person.id)) continue;

      const group = [person];
      used.add(person.id);

      const pair = couples.find(c =>
        c.persona_1_id === person.id ||
        c.persona_2_id === person.id
      );

      if (pair) {
        const partnerId =
          pair.persona_1_id === person.id
            ? pair.persona_2_id
            : pair.persona_1_id;

        const partner = members.find(
          p => p.id === partnerId
        );

        if (partner && !used.has(partner.id)) {
          group.push(partner);
          used.add(partner.id);
        }
      }

      const centers = group
        .map(parentCenter)
        .filter(x => x !== null);

      groups.push({
        members: group,
        order: branchOrder.get(person.rama_id) ?? 0,
        center: centers.length
          ? centers.reduce((a, b) => a + b, 0) /
            centers.length
          : null,
        width:
          group.length * WIDTH +
          (group.length - 1) * GAP
      });
    }

    groups.sort((a, b) =>
      a.order - b.order ||
      (a.center ?? 0) - (b.center ?? 0)
    );

    const rows = [];
    let row = [];
    let rowWidth = 0;

    for (const group of groups) {
      const required =
        group.width + (row.length ? GROUP_GAP : 0);

      if (
        row.length &&
        rowWidth + required > maxWidth
      ) {
        rows.push({
          groups: row,
          width: rowWidth
        });

        row = [];
        rowWidth = 0;
      }

      rowWidth +=
        group.width + (row.length ? GROUP_GAP : 0);

      row.push(group);
    }

    if (row.length) {
      rows.push({
        groups: row,
        width: rowWidth
      });
    }

    for (let i = 0; i < rows.length; i++) {
      const currentRow = rows[i];

      let x = -currentRow.width / 2;

      const y =
        currentY + i * (HEIGHT + ROW_GAP);

      for (const group of currentRow.groups) {
        for (const person of group.members) {
          const position = { x, y };

          positions.set(person.id, position);

          nodes.push({
            id: person.id,
            type: 'person',
            position,
            data: person,
            draggable: false
          });

          x += WIDTH + GAP;
        }

        x += GROUP_GAP - GAP;
      }
    }

    currentY +=
      rows.length * HEIGHT +
      Math.max(0, rows.length - 1) * ROW_GAP +
      GENERATION_GAP;
  }

  const coloresRamas = [
    '#98742F',
    '#39765A',
    '#456C9B',
    '#98565B',
    '#80639B',
    '#B36B36',
    '#347E83',
    '#86634B',
    '#9B577D',
    '#697B36'
  ];

  const personasPorId = new Map(
    people.map(p => [p.id, p])
  );

  const salidas = new Map();

  for (const relation of relations) {
    const origen = relation.progenitor_id;

    if (!salidas.has(origen)) {
      salidas.set(origen, []);
    }

    salidas.get(origen).push(relation);
  }

  for (const relation of relations) {
    const hijo = personasPorId.get(relation.hijo_id);
    const orden = branchOrder.get(hijo?.rama_id) ?? 1;

    const indiceColor =
      Math.max(0, orden - 1) % coloresRamas.length;

    const color = coloresRamas[indiceColor];

    const conexiones =
      salidas.get(relation.progenitor_id);

    const indice = conexiones.findIndex(
      r => r.id === relation.id
    );

    const carril = indice % 5;

    edges.push({
      id: relation.id,
      source: relation.progenitor_id,
      target: relation.hijo_id,
      type: 'smoothstep',

      pathOptions: {
        borderRadius: 8,
        offset: 18 + carril * 12,
        stepPosition: 0.25 + carril * 0.12
      },

      style: {
        stroke: color,
        strokeWidth: 2.4,
        opacity: 0.9,
        strokeDasharray: relation.confirmado
          ? undefined
          : '7 5'
      }
    });
  }

  for (const couple of couples) {
    const a = positions.get(couple.persona_1_id);
    const b = positions.get(couple.persona_2_id);

    edges.push({
      id: 'pair-' + couple.id,
      source: couple.persona_1_id,
      target: couple.persona_2_id,
      sourceHandle: a.x <= b.x ? 'right' : 'left',
      targetHandle: a.x <= b.x ? 'left-in' : 'right-in',
      type: 'straight',
      style: {
        stroke: '#798665',
        strokeWidth: 1.5,
        strokeDasharray: '3 5'
      }
    });
  }

  return { nodes, edges };
}

