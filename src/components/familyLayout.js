export function buildFamilyUnits(data) {
  const people = new Map(
    data.personas.map(p => [p.id, p])
  );

  const parentsByChild = new Map();
  const units = new Map();

  // Registrar los progenitores de cada persona.
  for (const relation of data.relaciones) {
    const parent = people.get(relation.progenitor_id);
    const child = people.get(relation.hijo_id);

    if (!parent || !child) continue;

    if (!parentsByChild.has(child.id)) {
      parentsByChild.set(child.id, new Map());
    }

    const parents = parentsByChild.get(child.id);
    const previous = parents.get(parent.id);

    if (!previous || relation.confirmado) {
      parents.set(parent.id, relation);
    }
  }

  // Agrupar hijos con los mismos progenitores.
  for (const [childId, parents] of parentsByChild) {
    const parentIds = [...parents.keys()].sort();

    const key = parentIds.join('|');

    if (!units.has(key)) {
      units.set(key, {
        id: 'family-' + key,
        parentIds,
        parents: parentIds.map(id => people.get(id)),
        children: [],
        relations: [],
        confirmed: true
      });
    }

    const unit = units.get(key);

    const relations = [...parents.values()];

    unit.children.push({
      person: people.get(childId),
      relations,
      confirmed: relations.every(r => r.confirmado === true)
    });

    unit.relations.push(...relations);

    if (relations.some(r => r.confirmado !== true)) {
      unit.confirmed = false;
    }
  }

  const families = [...units.values()];

  // Identificar personas sin ascendencia registrada.
  const roots = data.personas.filter(
    p => !parentsByChild.has(p.id)
  );

  return {
    families,
    roots,
    people,
    parentsByChild
  };
}
