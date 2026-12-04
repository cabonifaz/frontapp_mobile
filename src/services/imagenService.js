// Sube imágenes a nuestro backend (POST /api/imagenes) y devuelve la URL pública.
// El recorte y la reducción se hacen en el teléfono antes de subir.
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import api from './api';

const ANCHO_MAXIMO = 1280;

async function preparar(localUri, cropParams) {
  const original = await manipulateAsync(localUri, []);   // solo para conocer las medidas reales
  let { width, height } = original;
  const acciones = [];

  if (cropParams) {
    const originX = Math.max(0, Math.min(Math.round(cropParams.x), width - 1));
    const originY = Math.max(0, Math.min(Math.round(cropParams.y), height - 1));
    width  = Math.max(1, Math.min(Math.round(cropParams.w), width - originX));
    height = Math.max(1, Math.min(Math.round(cropParams.h), height - originY));
    acciones.push({ crop: { originX, originY, width, height } });
  }
  if (width > ANCHO_MAXIMO) acciones.push({ resize: { width: ANCHO_MAXIMO } });

  const r = await manipulateAsync(localUri, acciones, { compress: 0.8, format: SaveFormat.JPEG });
  return r.uri;
}

export async function uploadImage(localUri, cropParams) {
  const uri = await preparar(localUri, cropParams);
  const formData = new FormData();
  formData.append('file', { uri, type: 'image/jpeg', name: 'photo.jpg' });

  const data = await api.post('/api/imagenes', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    transformRequest: (d) => d,   // axios no debe convertir el FormData
  });
  if (!data?.url) throw new Error('Error al subir la imagen');
  return data.url;
}
