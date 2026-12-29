import api from './api';

export const maestroService = {
  async canchas(busqueda = null) {
    const params = busqueda ? `?busqueda=${encodeURIComponent(busqueda)}` : '';
    return api.get(`/api/Maestro/canchas${params}`);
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
