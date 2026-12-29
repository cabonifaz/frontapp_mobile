import api from './api';
import { deporteActivo } from '../utils/deporteActivo';   // NUEVO (07): deporte elegido al entrar

export const usuarioService = {
  async menuPrincipal(idDeporte = deporteActivo()) {
    return api.get(`/api/Usuario/menu-principal?id_deporte=${idDeporte}`);
  },

  async cuestionario({ idDeporte, nivelFisico, nivelJuego, partidosSemanales, leccionesSemanales, edad, idGenero }) {
    return api.post('/api/Usuario/cuestionario', {
      id_deporte:          idDeporte,
      nivel_fisico:        nivelFisico,
      nivel_juego:         nivelJuego,
      partidos_semanales:  partidosSemanales,
      lecciones_semanales: leccionesSemanales,
      edad,
      id_genero:           idGenero,
    });
  },

  // Elimina la cuenta de quien está conectado (anonimiza y desactiva en el servidor)
  async eliminarCuenta() {
    return api.post('/api/Usuario/eliminar-cuenta');
  },

  async actualizarFoto(fotoPerfliUrl) {
    return api.put('/api/Usuario/foto-perfil', { foto_perfil_url: fotoPerfliUrl });
  },

  async perfil(idDeporte = deporteActivo()) {
    return api.get(`/api/Usuario/perfil?id_deporte=${idDeporte}`);
  },

  async deportes() {
    return api.get('/api/Usuario/deportes');
  },

  // NUEVO: true si la cuenta todavía no completó el cuestionario de registro (no tiene
  // perfil en ningún deporte). Pasa con las cuentas creadas con Google o Facebook.
  // Si no se puede consultar, devuelve false para no bloquear la entrada.
  async necesitaCuestionario() {
    try {
      const deportes = await api.get('/api/Usuario/deportes-disponibles');
      return Array.isArray(deportes) && deportes.length > 0
        && !deportes.some(d => Number(d.tengo_perfil) === 1);
    } catch (_) {
      return false;
    }
  },

  async misResultados({ pagina = 1, tamanoPagina = 10 } = {}) {
    return api.get(`/api/Usuario/mis-resultados?pagina=${pagina}&tamano_pagina=${tamanoPagina}`);
  },

  // NUEVO: datos privados (celular, fecha de nacimiento, sobre mí) para Editar perfil
  async misDatos() {
    return api.get('/api/Usuario/mis-datos');
  },

  // NUEVO: guarda Editar perfil. fechaNacimiento en formato 'AAAA-MM-DD' o null
  async actualizarPerfil({ nombre, apellidos, telefono, fechaNacimiento, sobreMi }) {
    return api.put('/api/Usuario/perfil', {
      nombre,
      apellidos,
      telefono:         telefono || null,
      fecha_nacimiento: fechaNacimiento || null,
      sobre_mi:         sobreMi || null,
    });
  },

  // APP-AVO-065 / 075: club y deportes que practica un jugador → { club, deportes: 'DEPORTE_FRONTON,...' }
  async clubDeportes(idUsuario) {
    return api.get(`/api/Usuario/club-deportes/${idUsuario}`);
  },

  // APP-AVO-065: club del que es socio (opcional). idClub = null → ninguno
  async actualizarClub(idClub) {
    return api.put('/api/Usuario/club', { id_club: idClub ?? null });
  },

  // APP-AVO-075: guarda los deportes que practica (entre 1 y 3). ids = [17, 19]
  async guardarDeportes(ids) {
    return api.put('/api/Usuario/deportes', { ids });
  },

  // APP-AVO-077: registra la entrada a un deporte para mostrarlo primero la próxima vez
  async marcarDeporteUso(idDeporte) {
    return api.put('/api/Usuario/deporte-uso', { id_deporte: idDeporte });
  },

  // APP-AVO-063: codigo = 'GENERO_MASCULINO' | 'GENERO_FEMENINO'
  async actualizarGenero(codigo) {
    return api.put('/api/Usuario/genero', { codigo });
  },

  // NUEVO (APP-AVO-036): codigo = 'MANO_DIESTRO' | 'MANO_ZURDO' | 'MANO_AMBIDIESTRO'
  async actualizarManoDominante(codigo) {
    return api.put('/api/Usuario/mano-dominante', { codigo });
  },

  async crearPerfilProfesor({ aniosExperiencia, descripcion, tarifaReferencial }) {
    return api.post('/api/Usuario/perfil-profesor', {
      anios_experiencia:  aniosExperiencia,
      descripcion,
      tarifa_referencial: tarifaReferencial,
    });
  },
};
