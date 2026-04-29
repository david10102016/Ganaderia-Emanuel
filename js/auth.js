// ============================================================
// auth.js — Lógica de autenticación
// Depende de: supabase.js (cargado antes)
// ============================================================

document.addEventListener('DOMContentLoaded', () => {

  // Si ya hay sesión activa, redirigir directo
  (async () => {
    const session = await getSession();
    if (session) {
      const usuario = await cargarSesionGlobal();
      if (usuario) redirigirPorRol(usuario.rol);
    }
  })();

  // ── Elementos del DOM ──────────────────────────────────────
  const formLogin        = document.getElementById('form-login');
  const formReset        = document.getElementById('form-reset');
  const inputEmail       = document.getElementById('input-email');
  const inputPassword    = document.getElementById('input-password');
  const inputResetEmail  = document.getElementById('input-reset-email');
  const btnLogin         = document.getElementById('btn-login');
  const btnReset         = document.getElementById('btn-reset');
  const btnTogglePass    = document.getElementById('btn-toggle-pass');
  const btnOlvide        = document.getElementById('btn-olvide');
  const btnVolverLogin   = document.getElementById('btn-volver-login');
  const panelLogin       = document.getElementById('panel-login');
  const panelReset       = document.getElementById('panel-reset');
  const mensajeError     = document.getElementById('mensaje-error');
  const mensajeExito     = document.getElementById('mensaje-exito');

  // ── Mostrar / ocultar contraseña ───────────────────────────
  btnTogglePass?.addEventListener('click', () => {
    const tipo = inputPassword.type === 'password' ? 'text' : 'password';
    inputPassword.type = tipo;
    btnTogglePass.innerHTML = tipo === 'password'
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/></svg>`;
  });

  // ── Cambiar entre panel login y recuperar contraseña ──────
  btnOlvide?.addEventListener('click', () => {
    panelLogin.classList.add('oculto');
    panelReset.classList.remove('oculto');
    limpiarMensajes();
  });

  btnVolverLogin?.addEventListener('click', () => {
    panelReset.classList.add('oculto');
    panelLogin.classList.remove('oculto');
    limpiarMensajes();
  });

  // ── SUBMIT: Login ──────────────────────────────────────────
  formLogin?.addEventListener('submit', async (e) => {
    e.preventDefault();
    limpiarMensajes();

    const email    = inputEmail.value.trim();
    const password = inputPassword.value;

    if (!email || !password) {
      mostrarError('Ingresa tu correo y contraseña.');
      return;
    }

    setBtnLoading(btnLogin, true, 'Ingresando...');

    const { data, error } = await db.auth.signInWithPassword({ email, password });

    if (error) {
      setBtnLoading(btnLogin, false, 'Ingresar');
      mostrarError(traducirError(error.message));
      sacudirFormulario();
      return;
    }

    // Verificar que esté en usuarios_app y activo
    const usuario = await cargarSesionGlobal();

    if (!usuario) {
      await db.auth.signOut();
      setBtnLoading(btnLogin, false, 'Ingresar');
      mostrarError('Tu cuenta no tiene acceso a este sistema. Contacta al administrador.');
      return;
    }

    if (!usuario.activo) {
      await db.auth.signOut();
      setBtnLoading(btnLogin, false, 'Ingresar');
      mostrarError('Tu cuenta está desactivada. Contacta al administrador.');
      return;
    }

    // Animación de éxito antes de redirigir
    mostrarExito('¡Bienvenido, ' + (usuario.persona?.nombre?.split(' ')[0] || 'Usuario') + '!');
    await esperar(900);
    redirigirPorRol(usuario.rol);
  });

  // ── SUBMIT: Recuperar contraseña ───────────────────────────
  formReset?.addEventListener('submit', async (e) => {
    e.preventDefault();
    limpiarMensajes();

    const email = inputResetEmail.value.trim();
    if (!email) {
      mostrarError('Ingresa tu correo electrónico.');
      return;
    }

    setBtnLoading(btnReset, true, 'Enviando...');

    const { error } = await db.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/nueva-password.html',
    });

    setBtnLoading(btnReset, false, 'Enviar enlace');

    if (error) {
      mostrarError(traducirError(error.message));
    } else {
      mostrarExito('Revisa tu correo. Te enviamos un enlace para cambiar tu contraseña.');
      inputResetEmail.value = '';
    }
  });

  // ── HELPERS ────────────────────────────────────────────────

  function redirigirPorRol(rol) {
    const destinos = {
      admin:      'dashboard.html',
      encargado:  'dashboard.html',
      vaquero:    'dashboard.html',
      partidario: 'panel-partidario.html',
    };
    window.location.href = destinos[rol] || 'dashboard.html';
  }

  function mostrarError(msg) {
    if (!mensajeError) return;
    mensajeError.textContent = msg;
    mensajeError.classList.remove('oculto');
    mensajeExito?.classList.add('oculto');
  }

  function mostrarExito(msg) {
    if (!mensajeExito) return;
    mensajeExito.textContent = msg;
    mensajeExito.classList.remove('oculto');
    mensajeError?.classList.add('oculto');
  }

  function limpiarMensajes() {
    mensajeError?.classList.add('oculto');
    mensajeExito?.classList.add('oculto');
  }

  function setBtnLoading(btn, loading, texto) {
    if (!btn) return;
    btn.disabled = loading;
    btn.querySelector('.btn-texto').textContent = texto;
    const spinner = btn.querySelector('.btn-spinner');
    if (spinner) spinner.classList.toggle('oculto', !loading);
  }

  function sacudirFormulario() {
    formLogin?.classList.add('sacudir');
    setTimeout(() => formLogin?.classList.remove('sacudir'), 500);
  }

  function traducirError(msg) {
    const errores = {
      'Invalid login credentials':         'Correo o contraseña incorrectos.',
      'Email not confirmed':               'Confirma tu correo antes de ingresar.',
      'Too many requests':                 'Demasiados intentos. Espera unos minutos.',
      'User not found':                    'No existe una cuenta con ese correo.',
      'Password should be at least 6 characters': 'La contraseña debe tener al menos 6 caracteres.',
    };
    return errores[msg] || 'Ocurrió un error. Intenta de nuevo.';
  }

  function esperar(ms) {
    return new Promise(r => setTimeout(r, ms));
  }
});
