import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { navigationRef } from '../navigation/navigationRef';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.100.10:5000';

const api = axios.create({
  baseURL: BASE_URL,
  // 60 s: en el plan free de Render el servidor se duerme y la primera petición tarda en despertarlo
  timeout: 60000,
  headers: { 
    'Content-Type': 'application/json', 
    'ngrok-skip-browser-warning': 'true' 
  },
});

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('jwt_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Sesión vencida: el servidor rechaza el token (401). Se cierra la sesión y se vuelve al
// inicio de sesión, en vez de dejar al usuario en una app vacía (sin datos).
let cerrandoSesion = false;
async function sesionVencida() {
  if (cerrandoSesion) return;
  cerrandoSesion = true;
  try {
    // require diferido: authService importa este archivo y evita el ciclo al cargar
    const { authService } = require('./authService');
    await authService.logout();
    if (navigationRef.isReady()) {
      navigationRef.reset({ index: 0, routes: [{ name: 'Login' }] });
    }
  } catch (e) {
    console.log('No se pudo cerrar la sesión vencida:', e?.message);
  } finally {
    setTimeout(() => { cerrandoSesion = false; }, 2000);
  }
}

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // 401 con un token enviado = sesión vencida (los 401 de /api/Auth son contraseña incorrecta, etc.)
    const url = error.config?.url || '';
    const llevabaToken = !!error.config?.headers?.Authorization;
    if (error.response?.status === 401 && llevabaToken && !url.includes('/api/Auth/')) {
      sesionVencida();
    }

    // Muestra en consola la causa exacta del fallo de red
    console.log('🔴 DETALLE DEL ERROR AXIOS:', {
      code: error.code,
      message: error.message,
      url: error.config?.url,
      baseURL: error.config?.baseURL,
    });

    const mensaje = error.response?.data?.mensaje || error.message || 'Error de conexión con el servidor';
    return Promise.reject(new Error(mensaje));
  }
);

export default api;