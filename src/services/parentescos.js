import { supabase } from './supabase';
import { verificarAdministrador } from './auth';

async function exigirAdministrador() {
  const autorizado = await verificarAdministrador();

  if (!autorizado) {
    throw new Error('Acceso administrativo no autorizado.');
  }
}

export async function agregarProgenitor(
  hijoId,
  progenitorId,
  confirmado = true
) {
  await exigirAdministrador();

  if (!hijoId || !progenitorId) {
    throw new Error('Debes seleccionar ambos integrantes.');
  }

  if (hijoId === progenitorId) {
    throw new Error('Una persona no puede ser su propio progenitor.');
  }

  const { data, error } = await supabase
    .from('relaciones')
    .insert({
      hijo_id: hijoId,
      progenitor_id: progenitorId,
      tipo: 'parental',
      confirmado: confirmado
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function eliminarProgenitor(relacionId) {
  await exigirAdministrador();

  const { data, error } = await supabase
    .from('relaciones')
    .delete()
    .eq('id', relacionId)
    .select('id')
    .single();

  if (error) throw error;

  return data;
}

export async function confirmarParentesco(
  relacionId,
  confirmado
) {
  await exigirAdministrador();

  const { data, error } = await supabase
    .from('relaciones')
    .update({ confirmado: Boolean(confirmado) })
    .eq('id', relacionId)
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function agregarPareja(
  personaA,
  personaB,
  tipoUnion = 'Pareja',
  fechaUnion = null,
  observaciones = null
) {
  await exigirAdministrador();

  if (!personaA || !personaB) {
    throw new Error('Debes seleccionar ambos integrantes.');
  }

  if (personaA === personaB) {
    throw new Error('Una persona no puede ser su propia pareja.');
  }

  const [persona1, persona2] = [
    personaA.toLowerCase(),
    personaB.toLowerCase()
  ].sort();

  const { data: existente, error: consultaError } =
    await supabase
      .from('parejas')
      .select('id')
      .eq('persona_1_id', persona1)
      .eq('persona_2_id', persona2)
      .maybeSingle();

  if (consultaError) throw consultaError;

  if (existente) {
    throw new Error('Esta pareja ya esta registrada.');
  }

  const { data, error } = await supabase
    .from('parejas')
    .insert({
      persona_1_id: persona1,
      persona_2_id: persona2,
      tipo_union: tipoUnion,
      fecha_union: fechaUnion || null,
      observaciones: observaciones || null
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function eliminarPareja(parejaId) {
  await exigirAdministrador();

  const { data, error } = await supabase
    .from('parejas')
    .delete()
    .eq('id', parejaId)
    .select('id')
    .single();

  if (error) throw error;

  return data;
}

export async function crearPersonaConParentesco(
  persona,
  referenciaId,
  tipo,
  confirmado = true
) {
  await exigirAdministrador();

  if (!referenciaId) {
    throw new Error('Selecciona un integrante de referencia.');
  }

  if (!['progenitor', 'hijo', 'pareja'].includes(tipo)) {
    throw new Error('Tipo de parentesco no valido.');
  }

  if (!String(persona.nombres || '').trim()) {
    throw new Error('Los nombres son obligatorios.');
  }

  const { data, error } = await supabase.rpc(
    'crear_persona_con_parentesco',
    {
      p_persona: persona,
      p_referencia: referenciaId,
      p_tipo: tipo,
      p_confirmado: Boolean(confirmado)
    }
  );

  if (error) throw error;

  return data;
}

