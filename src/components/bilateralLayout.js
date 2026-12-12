import { buildFamilyConnections } from './familyConnections.js';
import { buildFamilyUnits } from './familyLayout.js';

const WIDTH = 172;
const HEIGHT = 130;
const PERSON_GAP = 40;
const FAMILY_GAP = 65;
const BRANCH_GAP = 150;
const LEVEL_GAP = 340;

export function buildBilateralLayout(data, branch = 'all') {

  const genealogy = buildFamilyUnits(data);
  const positions = new Map();
  const nodes = [];
  const edges = [];

  const people = data.personas.filter(p =>
    branch === 'all' ||
    String(p.rama_id) === String(branch) ||
    Number(p.generacion) <= 2
  );

  const ids = new Set(people.map(p => p.id));

  const couples = data.parejas.filter(p =>
    ids.has(p.persona_1_id) &&
    ids.has(p.persona_2_id)
  );

  const colors = [
    '#98742F', '#39765A', '#456C9B',
    '#98565B', '#80639B', '#B36B36',
    '#347E83', '#86634B', '#9B577D',
    '#697B36'
  ];

  function add(person, x, y) {

    if (positions.has(person.id)) return;

    const position = { x, y };

    positions.set(person.id, position);

    nodes.push({
      id: person.id,
      type: 'person',
      position,
      data: person,
      draggable: false
    });
  }

  function groups(members) {

    const available = new Map(
      members.map(p => [p.id, p])
    );

    const used = new Set();
    const result = [];

    for (const person of members) {

      if (used.has(person.id)) continue;

      const group = [person];
      used.add(person.id);

      for (let i = 0; i < group.length; i++) {

        const current = group[i];

        for (const pair of couples) {

          const partnerId =
            pair.persona_1_id === current.id
              ? pair.persona_2_id
              : pair.persona_2_id === current.id
                ? pair.persona_1_id
                : null;

          if (
            partnerId &&
            available.has(partnerId) &&
            !used.has(partnerId)
          ) {
            group.push(available.get(partnerId));
            used.add(partnerId);
          }
        }
      }

      result.push(group);
    }

    return result;
  }

  // NUCLEO ANCESTRAL

  let coreWidth = 0;

  for (const generation of [1, 2]) {

    const members = people.filter(p =>
      Number(p.generacion) === generation
    );

    const units = groups(members);

    const totalWidth =
      members.length * WIDTH +
      Math.max(0, members.length - units.length) * PERSON_GAP +
      Math.max(0, units.length - 1) * FAMILY_GAP;

    coreWidth = Math.max(coreWidth, totalWidth);

    let x = -totalWidth / 2;

    const y = generation === 1 ? -240 : 0;

    for (const unit of units) {

      for (const person of unit) {
        add(person, x, y);
        x += WIDTH + PERSON_GAP;
      }

      x += FAMILY_GAP - PERSON_GAP;
    }
  }

  // ORGANIZACION DE RAMAS

  const branches = [...data.ramas]
    .sort((a,b) => a.orden - b.orden)
    .filter(r =>
      branch === 'all' ||
      String(r.id) === String(branch)
    )
    .map(r => {

      const members = people.filter(p =>
        String(p.rama_id) === String(r.id) &&
        Number(p.generacion) >= 3
      );

      const generations = [...new Set(
        members.map(p => Number(p.generacion))
      )];

      const maxCount = Math.max(
        1,
        ...generations.map(g =>
          members.filter(p =>
            Number(p.generacion) === g
          ).length
        )
      );

      return {
        ...r,
        members,
        height: Math.max(
          400,
          maxCount * (HEIGHT + FAMILY_GAP)
        )
      };
    });

  // EQUILIBRIO ENTRE AMBOS LADOS

  const left = [];
  const right = [];

  let leftHeight = 0;
  let rightHeight = 0;

  const orderedBranches = [...branches]
    .sort((a,b) => b.height - a.height);

  for (const rama of orderedBranches) {

    if (leftHeight <= rightHeight) {
      left.push(rama);
      leftHeight += rama.height + BRANCH_GAP;
    } else {
      right.push(rama);
      rightHeight += rama.height + BRANCH_GAP;
    }
  }

  const coreRadius = coreWidth / 2 + 280;

  function placeSide(branches, direction) {

    const totalHeight = branches.reduce(
      (sum,r) => sum + r.height + BRANCH_GAP, 0
    );

    let startY = -totalHeight / 2;

    for (const rama of branches) {

      const centerY = startY + rama.height / 2;

      const generations = [...new Set(
        rama.members.map(p => Number(p.generacion))
      )].sort((a,b) => a-b);

      for (const generation of generations) {

        const members = rama.members.filter(p =>
          Number(p.generacion) === generation
        );

        function parentY(person) {

          const parents =
            genealogy.parentsByChild.get(person.id);

          if (!parents) return centerY;

          const known = [...parents.keys()]
            .map(id => positions.get(id))
            .filter(Boolean);

          return known.length
            ? known.reduce((s,p) => s+p.y,0) /
              known.length
            : centerY;
        }

        members.sort((a,b) =>
          parentY(a) - parentY(b)
        );

        const units = groups(members);

        const total =
          members.length * HEIGHT +
          Math.max(0, members.length - units.length) * PERSON_GAP +
          Math.max(0, units.length - 1) * FAMILY_GAP;

        let y = centerY - total / 2;

        const x =
          direction * (
            coreRadius +
            (generation - 3) * LEVEL_GAP
          ) - WIDTH / 2;

        for (const unit of units) {

          for (const person of unit) {

            add(person,x,y);
            y += HEIGHT + PERSON_GAP;
          }

          y += FAMILY_GAP - PERSON_GAP;
        }
      }

      startY += rama.height + BRANCH_GAP;
    }
  }

  placeSide(left,-1);
  placeSide(right,1);

  // CONSERVAR INTEGRANTES SIN RAMA ASIGNADA

  const remaining = people.filter(p =>
    !positions.has(p.id)
  );

  const bottom = Math.max(
    0,
    ...[...positions.values()].map(p => p.y + HEIGHT)
  );

  remaining.forEach((p,i) => {
    add(p, i * (WIDTH + FAMILY_GAP), bottom + 250);
  });

  // RELACIONES PARENTALES REALES

  const peopleById = new Map(
    people.map(p => [p.id,p])
  );

  const branchOrder = new Map(
    data.ramas.map(r => [String(r.id),r.orden])
  );

  for (const relation of data.relaciones) {

    const a = positions.get(relation.progenitor_id);
    const b = positions.get(relation.hijo_id);

    if (!a || !b) continue;

    const child = peopleById.get(relation.hijo_id);

    const order =
      branchOrder.get(String(child?.rama_id)) ?? 1;

    const color =
      colors[Math.max(0,order-1) % colors.length];

    const central = Number(child?.generacion) <= 2;

    const direction = b.x >= a.x;

    edges.push({
      id: relation.id,
      source: relation.progenitor_id,
      target: relation.hijo_id,

      ...(central ? {} : {
        sourceHandle: direction ? 'right' : 'left',
        targetHandle: direction ? 'left-in' : 'right-in'
      }),

      type: 'smoothstep',

      pathOptions: {
        borderRadius: 12,
        offset: 30
      },

      style: {
        stroke: central ? '#a58d58' : color,
        strokeWidth: 2,
        opacity: 0.85,
        strokeDasharray:
          relation.confirmado ? undefined : '7 5'
      }
    });
  }

  // RELACIONES CONYUGALES

  for (const pair of couples) {

    const a = positions.get(pair.persona_1_id);
    const b = positions.get(pair.persona_2_id);

    if (!a || !b) continue;

    const vertical =
      Math.abs(a.x-b.x) < WIDTH/2;

    const direction = b.x >= a.x;

    edges.push({
      id: 'pair-' + pair.id,
      source: pair.persona_1_id,
      target: pair.persona_2_id,

      ...(vertical && b.y >= a.y ? {} : {
        sourceHandle: direction ? 'right' : 'left',
        targetHandle: direction ? 'left-in' : 'right-in'
      }),

      type: 'smoothstep',

      style: {
        stroke: '#b49a60',
        strokeWidth: 3
      }
    });
  }

  // ROTACION DE 90 GRADOS

  for (const node of nodes) {

    const oldX = node.position.x + WIDTH / 2;
    const oldY = node.position.y + HEIGHT / 2;

    node.position = {
      x: -oldY * 1.25 - WIDTH / 2,
      y: oldX - HEIGHT / 2
    };

    positions.set(node.id, node.position);
  }

  // REORIENTAR CONEXIONES

  for (const edge of edges) {

    const a = positions.get(edge.source);
    const b = positions.get(edge.target);

    if (!a || !b) continue;

    const dx = b.x - a.x;
    const dy = b.y - a.y;

    if (Math.abs(dx) > Math.abs(dy)) {

      edge.sourceHandle =
        dx >= 0 ? 'right' : 'left';

      edge.targetHandle =
        dx >= 0 ? 'left-in' : 'right-in';

    } else {

      edge.sourceHandle =
        dy >= 0 ? 'bottom-out' : 'top-out';

      edge.targetHandle =
        dy >= 0 ? 'top-in' : 'bottom-in';
    }

    if (edge.id.startsWith('pair-')) {
      edge.type = 'straight';
    }
  }

  return buildFamilyConnections(data, nodes);
}


