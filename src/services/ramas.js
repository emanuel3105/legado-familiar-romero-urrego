import { supabase } from './supabase';
import { verificarAdministrador } from './auth';

async function exigirAdministrador() {
  const autorizado = await verificarAdministrador();

  if (!autorizado) {
    throw new Error('Acceso administrativo no autorizado.');
  }
}

function prepararRama(rama) {
  const nombre = String(rama.nombre || '').trim();
  const orden = Number(rama.orden);

  if (!nombre) {
    throw new Error('El nombre de la rama es obligatorio.');
  }

  if (!Number.isInteger(orden) || orden < 1) {
    throw new Error('El orden debe ser un entero positivo.');
  }

  return {
    nombre,
    descripcion: String(rama.descripcion || '').trim() || null,
    orden
  };
}

export async function crearRama(rama) {
  await exigirAdministrador();

  const { data, error } = await supabase
    .from('ramas')
    .insert(prepararRama(rama))
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function actualizarRama(id, rama) {
  await exigirAdministrador();

  const { data, error } = await supabase
    .from('ramas')
    .update(prepararRama(rama))
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;

  return data;
}

