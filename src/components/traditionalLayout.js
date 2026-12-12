import { buildFamilyUnits } from './familyLayout.js';

const WIDTH = 172;
const HEIGHT = 130;
const GAP = 30;
const LEVEL = 310;
const FAMILY_GAP = 110;

export function buildTraditionalLayout(data, branch = 'all') {

  const genealogy = buildFamilyUnits(data);

  const people = data.personas.filter(p =>
    branch === 'all' ||
    String(p.rama_id) === String(branch) ||
    Number(p.generacion) <= 2
  );

  const ids = new Set(people.map(p => p.id));
  const positions = new Map();
  const nodes = [];
  const edges = [];
  const visited = new Set();

  const families = genealogy.families
    .map(f => ({
      ...f,
      parents: f.parents.filter(p => ids.has(p.id)),
      children: f.children.filter(c => ids.has(c.person.id))
    }))
    .filter(f => f.parents.length && f.children.length);

  const partners = new Map();

  for (const pair of data.parejas) {

    if (!ids.has(pair.persona_1_id) ||
        !ids.has(pair.persona_2_id)) continue;

    if (!partners.has(pair.persona_1_id))
      partners.set(pair.persona_1_id, []);

    if (!partners.has(pair.persona_2_id))
      partners.set(pair.persona_2_id, []);

    partners.get(pair.persona_1_id).push(pair.persona_2_id);
    partners.get(pair.persona_2_id).push(pair.persona_1_id);
  }

  const peopleMap = new Map(
    people.map(p => [p.id, p])
  );

  function addPerson(person, x, y) {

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

  function familyGroup(person) {

    const group = [person];

    for (const id of partners.get(person.id) || []) {

      const partner = peopleMap.get(id);

      if (partner &&
          !visited.has(id) &&
          !genealogy.parentsByChild.has(id)) {
        group.push(partner);
      }
    }

    return group;
  }

  function buildTree(person, path = new Set()) {

    if (visited.has(person.id) ||
        path.has(person.id)) return null;

    const nextPath = new Set(path);
    nextPath.add(person.id);

    const group = familyGroup(person);

    group.forEach(p => visited.add(p.id));

    const groupIds = new Set(group.map(p => p.id));

    const children = [];

    for (const family of families) {

      if (!family.parents.some(p =>
        groupIds.has(p.id))) continue;

      for (const child of family.children) {

        const subtree = buildTree(
          child.person,
          nextPath
        );

        if (subtree) children.push(subtree);
      }
    }

    const ownWidth =
      group.length * WIDTH +
      (group.length - 1) * GAP;

    const childrenWidth = children.reduce(
      (sum, child) => sum + child.width, 0
    ) + Math.max(0, children.length - 1) * FAMILY_GAP;

    return {
      group,
      children,
      ownWidth,
      childrenWidth,
      width: Math.max(ownWidth, childrenWidth)
    };
  }

  function placeTree(tree, x, depth) {

    const center = x + tree.width / 2;

    let px = center - tree.ownWidth / 2;

    for (const person of tree.group) {

      addPerson(person, px, depth * LEVEL);

      px += WIDTH + GAP;
    }

    let childX = center - tree.childrenWidth / 2;

    for (const child of tree.children) {

      placeTree(child, childX, depth + 1);

      childX += child.width + FAMILY_GAP;
    }
  }

  const roots = people
    .filter(p => !genealogy.parentsByChild.has(p.id))
    .sort((a,b) =>
      Number(a.generacion) - Number(b.generacion)
    );

  let cursor = 0;

  for (const person of [...roots, ...people]) {

    const tree = buildTree(person);

    if (!tree) continue;

    placeTree(
      tree,
      cursor,
      Math.max(0, Number(person.generacion || 1) - 1)
    );

    cursor += tree.width + FAMILY_GAP * 2;
  }

  // Reorganizar el nucleo ancestral.

  const descendants = nodes.filter(n =>
    Number(n.data.generacion) >= 3
  );

  const centerX = descendants.length
    ? (
        Math.min(...descendants.map(n => n.position.x)) +
        Math.max(...descendants.map(n => n.position.x + WIDTH))
      ) / 2
    : 0;

  for (const generation of [1, 2]) {

    const ancestors = nodes.filter(n =>
      Number(n.data.generacion) === generation
    );

    const ancestorGap = generation === 2 ? 30 : 55;

    const totalWidth =
      ancestors.length * WIDTH +
      Math.max(0, ancestors.length - 1) * ancestorGap;

    let x = centerX - totalWidth / 2;

    for (const node of ancestors) {

      node.position = {
        x,
        y: (generation - 1) * LEVEL
      };

      positions.set(node.id, node.position);

      x += WIDTH + ancestorGap;
    }
  }

  function addEdge(id, source, target,
                   sourceHandle, targetHandle,
                   color, confirmed = true) {

    edges.push({
      id,
      source,
      target,
      sourceHandle,
      targetHandle,
      type: 'smoothstep',
      pathOptions: {
        borderRadius: 0,
        offset: 25
      },
      style: {
        stroke: color,
        strokeWidth: 2,
        strokeDasharray: confirmed ? undefined : '7 5'
      }
    });
  }

  for (const family of families) {

    const parents = family.parents.filter(p =>
      positions.has(p.id)
    );

    const children = family.children.filter(c =>
      positions.has(c.person.id)
    );

    if (!parents.length || !children.length) continue;

    if (parents.length === 1) {

      for (const child of children) {

        const relation = child.relations.find(r =>
          r.progenitor_id === parents[0].id
        );

        addEdge(
          'parent-' + parents[0].id + '-' + child.person.id,
          parents[0].id,
          child.person.id,
          'bottom-out',
          'top-in',
          '#71836a',
          relation?.confirmado === true
        );
      }

      continue;
    }

    const ordered = [...parents].sort((a,b) =>
      positions.get(a.id).x - positions.get(b.id).x
    );

    const first = positions.get(ordered[0].id);
    const last = positions.get(ordered[ordered.length-1].id);

    const ux = (first.x + WIDTH + last.x) / 2;
    const uy = Math.max(...parents.map(p =>
      positions.get(p.id).y + HEIGHT
    )) + 35;

    const unionId = 'union-' + family.id;

    nodes.push({
      id: unionId,
      type: 'union',
      position: { x: ux - 5, y: uy - 5 },
      data: { color: '#71836a' },
      draggable: false,
      selectable: false
    });

    for (const parent of parents) {

      addEdge(
        unionId + '-' + parent.id,
        parent.id,
        unionId,
        'bottom-out',
        'top-in',
        '#71836a',
        children.every(c =>
          c.relations.some(r =>
            r.progenitor_id === parent.id &&
            r.confirmado === true
          )
        )
      );
    }

    for (const child of children) {

      addEdge(
        unionId + '-' + child.person.id,
        unionId,
        child.person.id,
        'bottom-out',
        'top-in',
        '#71836a',
        child.confirmed
      );
    }
  }

  for (const pair of data.parejas) {

    const a = positions.get(pair.persona_1_id);
    const b = positions.get(pair.persona_2_id);

    if (!a || !b) continue;

    const direction = b.x >= a.x;

    edges.push({
      id: 'pair-' + pair.id,
      source: pair.persona_1_id,
      target: pair.persona_2_id,
      sourceHandle: direction ? 'right' : 'left',
      targetHandle: direction ? 'left-in' : 'right-in',
      type: a.y === b.y ? 'straight' : 'smoothstep',
      style: {
        stroke: '#b49a60',
        strokeWidth: 3
      }
    });
  }

  return { nodes, edges };
}


