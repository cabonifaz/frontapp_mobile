import api from './api';
import { deporteActivo } from '../utils/deporteActivo';   // NUEVO (07): deporte elegido al entrar

export const partidoService = {
  // De una lista de partidos, devuelve [{ id_partido, es_mixto }] solo para los de dobles con ambos géneros
  async mixtos(ids) {
    return api.post('/api/Partido/mixtos', { ids });
  },

  async buscarRankeado({ idDeporte = deporteActivo(), idCancha = null, fecha = null, hora = null, idTipoJuego = null } = {}) {
    const params = new URLSearchParams({ id_deporte: idDeporte });
    if (idCancha) params.append('id_cancha', idCancha);
    if (fecha) params.append('fecha', fecha);
    if (hora) params.append('hora', hora);
    if (idTipoJuego) params.append('id_tipo_juego', idTipoJuego);
    return api.get(`/api/PartidoRankeado/buscar?${params}`);
  },

  async buscarAmistoso({ idDeporte = deporteActivo(), idCancha = null, fecha = null, hora = null, idTipoJuego = null } = {}) {
    const params = new URLSearchParams({ id_deporte: idDeporte });
    if (idCancha) params.append('id_cancha', idCancha);
    if (fecha) params.append('fecha', fecha);
    if (hora) params.append('hora', hora);
    if (idTipoJuego) params.append('id_tipo_juego', idTipoJuego);
    return api.get(`/api/PartidoAmistoso/buscar?${params}`);
  },

  async crearRankeado(datos) {
    return api.post('/api/PartidoRankeado/crear', datos);
  },

  async crearAmistoso(datos) {
    return api.post('/api/PartidoAmistoso/crear', datos);
  },

  // NUEVO: amistoso directo contra un amigo. datos incluye id_rival
  async crearAmistosoDirecto(datos) {
    return api.post('/api/PartidoAmistoso/crear-directo', datos);
  },

  // NUEVO: retos directos que me enviaron mis amigos
  async retosRecibidos(idDeporte = deporteActivo()) {
    return api.get(`/api/Partido/retos-recibidos?id_deporte=${idDeporte}`);
  },

  // NUEVO: aceptar / rechazar un reto directo
  async responderReto(idPartido, aceptar) {
    return api.post(`/api/Partido/${idPartido}/responder-reto`, { aceptar });
  },

  async postular(idPartido) {
    return api.post(`/api/Partido/postular/${idPartido}`);
  },

  // Método específico para consolidar el flujo de Retar / Postular a un partido existente
  async retarJugador(idPartido) {
    return api.post(`/api/Partido/postular/${idPartido}`);
  },

  async repostular(idPartido) {
    return api.post(`/api/Partido/${idPartido}/repostular`);
  },

  // NUEVO (08): retirarse de un partido confirmado (antes de empezar = retiro; en vivo = abandono)
  async retirarse(idPartido) {
    return api.post(`/api/Partido/${idPartido}/retirarse`);
  },

  // NUEVO (08): dobles — invitar a un amigo a reemplazar al compañero que se retiró
  async invitarSustituto(idPartido, idAmigo) {
    return api.post(`/api/Partido/${idPartido}/sustituto`, { id_amigo: idAmigo });
  },

  async responderSustituto(idPartido, aceptar) {
    return api.post(`/api/Partido/${idPartido}/sustituto/responder`, { aceptar });
  },

  async cancelar(idPartido) {
    return api.post(`/api/Partido/${idPartido}/cancelar`);
  },

  async listarMisPartidos(idDeporte = deporteActivo()) {
    return api.get(`/api/GestionPartido?id_deporte=${idDeporte}`);
  },

  async detalle(idPartido) {
    return api.get(`/api/GestionPartido/${idPartido}`);
  },

  // Alias de compatibilidad para llamadas a obtenerDetalle
  async obtenerDetalle(idPartido) {
    return this.detalle(idPartido);
  },

  async marcarLeido(idPartido) {
    return api.post(`/api/GestionPartido/${idPartido}/marcar-leido`);
  },

  // ── Métodos de Chat (NoSQL) ─────────────────────────
  async obtenerMensajesChat(idPartido) {
    return api.get(`/api/Chat/partido/${idPartido}`);
  },

  async enviarMensajeChat(idPartido, mensaje) {
    return api.post('/api/Chat/enviar', { idPartido, mensaje });
  },
};