import React from 'react';
import { Ionicons } from '@expo/vector-icons';

// Símbolo de género (♂ / ♀) en negro, para mostrar junto al nombre en el perfil.
// genero = 'GENERO_MASCULINO' | 'GENERO_FEMENINO' | null
export function IconoGenero({ genero, size = 20 }) {
  if (genero === 'GENERO_MASCULINO') return <Ionicons name="male" size={size} color="#000000" />;
  if (genero === 'GENERO_FEMENINO') return <Ionicons name="female" size={size} color="#000000" />;
  return null;
}
