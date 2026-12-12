import { supabase } from './supabase';
import { verificarAdministrador } from './auth';

async function exigirAdministrador() {
  const autorizado = await verificarAdministrador();

  if (!autorizado) {
    throw new Error('Acceso administrativo no autorizado.');
  }
}

function prepararPersona(persona) {
  const nombres = String(persona.nombres || '').trim();

  if (!nombres) {
    throw new Error('Los nombres son obligatorios.');
  }

  return {
    nombres,
    apellidos: persona.apellidos?.trim() || null,
    generacion: persona.generacion === '' ||
      persona.generacion == null
      ? null : Number(persona.generacion),
    rama_id: persona.rama_id === '' ||
      persona.rama_id == null
      ? null : Number(persona.rama_id),
    fecha_nacimiento: persona.fecha_nacimiento || null,
    fecha_fallecimiento: persona.fecha_fallecimiento || null,
    lugar_nacimiento: persona.lugar_nacimiento?.trim() || null,
    biografia: persona.biografia?.trim() || null,
    datos_por_confirmar: Boolean(persona.datos_por_confirmar),
    actualizado_en: new Date().toISOString()
  };
}

export async function actualizarPersona(id, persona) {
  await exigirAdministrador();

  const { data, error } = await supabase
    .from('personas')
    .update(prepararPersona(persona))
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function crearPersona(persona) {
  await exigirAdministrador();

  const { data, error } = await supabase
    .from('personas')
    .insert(prepararPersona(persona))
    .select()
    .single();

  if (error) throw error;

  return data;
}
