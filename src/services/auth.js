import { supabase } from './supabase';

export async function verificarAdministrador() {
  const { data: { user }, error } =
    await supabase.auth.getUser();

  if (error || !user) return false;

  const { data: perfil, error: errorPerfil } =
    await supabase
      .from('usuarios_familiares')
      .select('rol, activo')
      .eq('id', user.id)
      .maybeSingle();

  if (errorPerfil || !perfil) return false;

  return perfil.rol === 'administrador'
    && perfil.activo === true;
}

export async function iniciarSesion(email, password) {
  const { error } =
    await supabase.auth.signInWithPassword({
      email,
      password
    });

  if (error) throw error;

  const autorizado = await verificarAdministrador();

  if (!autorizado) {
    await supabase.auth.signOut();
    throw new Error('Acceso administrativo no autorizado');
  }

  return true;
}

export async function cerrarSesion() {
  const { error } = await supabase.auth.signOut();

  if (error) throw error;
}
