import api from './api';

export const maestroService = {
  async canchas(busqueda = null) {
    const params = busqueda ? `?busqueda=${encodeURIComponent(busqueda)}` : '';
    return api.get(`/api/Maestro/canchas${params}`);
  },

  // Selector de canchas: clubes con su cantidad de canchas (el club del usuario primero)
  async clubesCanchas(idDeporte = null) {
    const params = idDeporte ? `?id_deporte=${encodeURIComponent(idDeporte)}` : '';
    return api.get(`/api/Maestro/clubes-canchas${params}`);
  },

  // Selector de canchas: las canchas de un club
  async canchasDeClub(idClub, idDeporte = null) {
    const params = idDeporte ? `?id_deporte=${encodeURIComponent(idDeporte)}` : '';
    return api.get(`/api/Maestro/clubes/${idClub}/canchas${params}`);
  },

  // APP-AVO-064: catálogo de clubes (id_club, nombre, departamento)
  async clubes() {
    return api.get('/api/Maestro/clubes');
  },

  async deportes() {
    return api.get('/api/Maestro/deportes');
  },

  async categoria(codigo) {
    return api.get(`/api/Maestro/categoria?codigo=${encodeURIComponent(codigo)}`);
  },
};
