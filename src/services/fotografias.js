import { supabase } from './supabase';
import { verificarAdministrador } from './auth';

const BUCKET = 'fotografias-familiares';

const MAX_SIZE = 5 * 1024 * 1024;

const FORMATOS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

async function exigirAdministrador() {
  const autorizado = await verificarAdministrador();

  if (!autorizado) {
    throw new Error('Acceso administrativo no autorizado.');
  }
}

function validarArchivo(archivo) {
  if (!archivo || archivo.size === 0) {
    throw new Error('Selecciona una fotografia valida.');
  }

  if (!FORMATOS[archivo.type]) {
    throw new Error('Solo se permiten imagenes JPG, PNG y WebP.');
  }

  if (archivo.size > MAX_SIZE) {
    throw new Error('La fotografia supera los 5 MB.');
  }
}

export function obtenerUrlFotografia(ruta) {
  if (!ruta) return null;

  const { data } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(ruta);

  return data.publicUrl;
}

export async function obtenerFotografias(personaId) {
  const { data, error } = await supabase
    .from('fotografias')
    .select('*')
    .eq('persona_id', personaId)
    .order('creado_en', { ascending: false });

  if (error) throw error;

  return data.map(foto => ({
    ...foto,
    url: obtenerUrlFotografia(foto.ruta_archivo)
  }));
}

export async function subirFotografia(
  personaId,
  archivo,
  descripcion = '',
  fecha = null
) {
  await exigirAdministrador();
  validarArchivo(archivo);

  if (!personaId) {
    throw new Error('Selecciona un integrante.');
  }

  const extension = FORMATOS[archivo.type];

  const ruta =
    `${personaId}/album/${crypto.randomUUID()}.${extension}`;

  const { error: errorArchivo } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, archivo, {
      contentType: archivo.type,
      upsert: false
    });

  if (errorArchivo) throw errorArchivo;

  const { data, error } = await supabase
    .from('fotografias')
    .insert({
      persona_id: personaId,
      ruta_archivo: ruta,
      descripcion: descripcion.trim() || null,
      fecha_fotografia: fecha || null
    })
    .select()
    .single();

  if (error) {
    const { error: errorLimpieza } = await supabase.storage
      .from(BUCKET)
      .remove([ruta]);

    if (errorLimpieza) {
      throw new Error(
        'No se pudo registrar la fotografia ni limpiar el archivo: ' +
        ruta
      );
    }

    throw error;
  }

  return {
    ...data,
    url: obtenerUrlFotografia(ruta)
  };
}

export async function subirRetrato(personaId, archivo) {
  await exigirAdministrador();
  validarArchivo(archivo);

  if (!personaId) {
    throw new Error('Selecciona un integrante.');
  }

  const extension = FORMATOS[archivo.type];

  const ruta =
    `${personaId}/retratos/${crypto.randomUUID()}.${extension}`;

  const { error: errorArchivo } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, archivo, {
      contentType: archivo.type,
      upsert: false
    });

  if (errorArchivo) throw errorArchivo;

  const url = obtenerUrlFotografia(ruta);

  const { data, error } = await supabase
    .from('personas')
    .update({
      fotografia_url: url,
      actualizado_en: new Date().toISOString()
    })
    .eq('id', personaId)
    .select()
    .single();

  if (error) {
    const { error: errorLimpieza } = await supabase.storage
      .from(BUCKET)
      .remove([ruta]);

    if (errorLimpieza) {
      throw new Error(
        'No se pudo guardar el retrato ni limpiar el archivo: ' +
        ruta
      );
    }

    throw error;
  }

  return data;
}

export async function actualizarFotografia(
  id,
  descripcion,
  fecha
) {
  await exigirAdministrador();

  const { data, error } = await supabase
    .from('fotografias')
    .update({
      descripcion: descripcion.trim() || null,
      fecha_fotografia: fecha || null
    })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;

  return {
    ...data,
    url: obtenerUrlFotografia(data.ruta_archivo)
  };
}


export async function eliminarFotografia(fotoId) {
  await exigirAdministrador();

  const { data: foto, error: consultaError } = await supabase
    .from('fotografias')
    .select('*')
    .eq('id', fotoId)
    .single();

  if (consultaError) throw consultaError;

  const url = obtenerUrlFotografia(foto.ruta_archivo);

  const { data: referencias, error: referenciaError } = await supabase
    .from('personas')
    .select('id')
    .eq('fotografia_url', url);

  if (referenciaError) throw referenciaError;

  if (referencias.length > 0) {
    throw new Error(
      'Esta fotografia se utiliza como retrato principal. Retira primero el retrato.'
    );
  }

  const { error: errorRegistro } = await supabase
    .from('fotografias')
    .delete()
    .eq('id', fotoId)
    .select('id')
    .single();

  if (errorRegistro) throw errorRegistro;

  const { error: errorArchivo } = await supabase.storage
    .from(BUCKET)
    .remove([foto.ruta_archivo]);

  return {
    id: fotoId,
    advertencia: errorArchivo
      ? 'Registro eliminado, pero queda pendiente limpiar el archivo: ' + foto.ruta_archivo
      : null
  };
}

export async function eliminarTodasFotografias(personaId) {
  await exigirAdministrador();

  if (!personaId) {
    throw new Error('Selecciona un integrante.');
  }

  const fotos = await obtenerFotografias(personaId);

  const resultado = {
    eliminadas: [],
    errores: [],
    advertencias: []
  };

  for (const foto of fotos) {
    try {
      const eliminada = await eliminarFotografia(foto.id);

      resultado.eliminadas.push(foto.id);

      if (eliminada.advertencia) {
        resultado.advertencias.push(eliminada.advertencia);
      }
    } catch (error) {
      resultado.errores.push({
        id: foto.id,
        mensaje: error.message
      });
    }
  }

  return resultado;
}

export async function eliminarRetrato(personaId) {
  await exigirAdministrador();

  if (!personaId) {
    throw new Error('Selecciona un integrante.');
  }

  const { data, error } = await supabase
    .from('personas')
    .update({
      fotografia_url: null,
      actualizado_en: new Date().toISOString()
    })
    .eq('id', personaId)
    .select()
    .single();

  if (error) throw error;

  return data;
}

