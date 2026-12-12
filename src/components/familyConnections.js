import { buildFamilyUnits } from './familyLayout.js';

export function buildFamilyConnections(data, nodes) {

  const genealogy = buildFamilyUnits(data);

  const positions = new Map(
    nodes.filter(n => n.type === 'person')
      .map(n => [n.id, {
        x: n.position.x + 86,
        y: n.position.y + 65
      }])
  );

  const unions = [];
  const edges = [];

  const colors = [
    '#98742F', '#39765A', '#456C9B',
    '#98565B', '#80639B', '#B36B36',
    '#347E83', '#86634B', '#9B577D',
    '#697B36'
  ];

  const branchOrder = new Map(
    data.ramas.map(r => [String(r.id), r.orden])
  );

  function connect(id, source, target, color, confirmed, type) {

    const a = positions.get(source);
    const b = positions.get(target);

    if (!a || !b) return;

    const dx = b.x - a.x;
    const dy = b.y - a.y;

    const horizontal = Math.abs(dx) > Math.abs(dy);

    const out = horizontal
      ? (dx >= 0 ? 'right' : 'left')
      : (dy >= 0 ? 'bottom' : 'top');

    const input = horizontal
      ? (dx >= 0 ? 'left' : 'right')
      : (dy >= 0 ? 'top' : 'bottom');

    const sourceUnion = source.startsWith('union-');

    edges.push({
      id,
      source,
      target,

      sourceHandle:
        sourceUnion || !horizontal
          ? out + '-out'
          : out,

      targetHandle: input + '-in',

      type: type || 'smoothstep',

      pathOptions: {
        borderRadius: 8,
        offset: 20
      },

      style: {
        stroke: color,
        strokeWidth: 2,
        strokeDasharray: confirmed
          ? undefined
          : '7 5'
      }
    });
  }

  for (const family of genealogy.families) {

    const parents = family.parentIds
      .filter(id => positions.has(id));

    const children = family.children
      .filter(c => positions.has(c.person.id));

    if (!parents.length || !children.length) continue;

    const order = branchOrder.get(
      String(children[0].person.rama_id)
    ) ?? 1;

    const color =
      colors[Math.max(0, order - 1) % colors.length];

    // Familias con un solo progenitor visible.

    if (parents.length === 1) {

      for (const child of children) {

        const relation = child.relations.find(
          r => r.progenitor_id === parents[0]
        );

        connect(
          'parent-' + parents[0] + '-' + child.person.id,
          parents[0],
          child.person.id,
          color,
          relation?.confirmado === true
        );
      }

      continue;
    }

    // Punto compartido por progenitores reales.

    const px = parents.reduce(
      (s,id) => s + positions.get(id).x, 0
    ) / parents.length;

    const py = parents.reduce(
      (s,id) => s + positions.get(id).y, 0
    ) / parents.length;

    const unionId = 'union-' + family.id;

    positions.set(unionId, {
      x: px,
      y: py
    });

    unions.push({
      id: unionId,
      type: 'union',
      position: {
        x: px - 5,
        y: py - 5
      },
      data: { color },
      draggable: false,
      selectable: false
    });

    for (const parent of parents) {

      const confirmed = children.every(c =>
        c.relations.some(r =>
          r.progenitor_id === parent &&
          r.confirmado === true
        )
      );

      connect(
        unionId + '-parent-' + parent,
        parent,
        unionId,
        color,
        confirmed,
        'straight'
      );
    }

    for (const child of children) {

      connect(
        unionId + '-child-' + child.person.id,
        unionId,
        child.person.id,
        color,
        child.confirmed
      );
    }
  }

  // Conservar las relaciones conyugales registradas.

  for (const pair of data.parejas) {

    connect(
      'pair-' + pair.id,
      pair.persona_1_id,
      pair.persona_2_id,
      '#b49a60',
      true,
      'straight'
    );
  }

  return {
    nodes: [...nodes, ...unions],
    edges
  };
}
