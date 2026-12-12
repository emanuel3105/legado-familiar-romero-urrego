import { supabase } from './supabase';

export async function obtenerGenealogia() {
  const tablas = [
    'personas',
    'relaciones',
    'parejas',
    'ramas'
  ];

  const resultados = await Promise.all(
    tablas.map(tabla =>
      supabase.from(tabla).select('*').order('id')
    )
  );

  resultados.forEach((resultado, indice) => {
    if (resultado.error) {
      throw new Error(
        tablas[indice] + ': ' + resultado.error.message
      );
    }
  });

  return {
    personas: resultados[0].data,
    relaciones: resultados[1].data,
    parejas: resultados[2].data,
    ramas: resultados[3].data
  };
}
