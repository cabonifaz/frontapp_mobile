import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { RankedLogo, RANKED_LIME } from '../../../components/common/RankedLogo';
import { authService } from '../../../services/authService';
import { cargarIdiomaGuardado } from '../../../i18n';
import { cargarDeporteActivo } from '../../../utils/deporteActivo';   // NUEVO (07)
import { usuarioService } from '../../../services/usuarioService';

const BG = '#0D1C27';

export function SplashScreen({ navigation }) {
  const { t } = useTranslation();

  useEffect(() => {
    (async () => {
      // NUEVO: aplica el idioma que eligió el usuario antes de mostrar la app
      await cargarIdiomaGuardado();
      const loggedIn = await authService.isLoggedIn();
      if (!loggedIn) { navigation.replace('Login'); return; }
      // NUEVO: cuenta sin cuestionario (Google / Facebook) → completar el registro
      const faltaCuestionario = await usuarioService.necesitaCuestionario();
      // Si el servidor rechazó el token (sesión vencida), api.js ya cerró la sesión: al inicio de sesión
      if (!(await authService.isLoggedIn())) { navigation.replace('Login'); return; }
      if (faltaCuestionario) {
        navigation.replace('Register', { completar: true });
        return;
      }
      // NUEVO (07): con sesión abierta entra al deporte que eligió; si no eligió, se le pregunta
      const deporte = await cargarDeporteActivo();
      navigation.replace(deporte ? 'MainTabs' : 'ElegirDeporte');
    })();
  }, []);

  return (
    <View style={styles.root}>
      <View style={styles.band1} />
      <View style={styles.band2} />
      <View style={styles.band3} />
      <View style={styles.center}>
        <RankedLogo size={52} />
        <Text style={styles.tagline}>{t('splash.lema')}</Text>
      </View>
      <ActivityIndicator size="large" color={RANKED_LIME} style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, alignItems: 'center', justifyContent: 'center' },

  band1: {
    position: 'absolute', width: 350, height: 1600,
    backgroundColor: 'rgba(255,255,255,0.045)',
    transform: [{ rotate: '32deg' }], top: -500, left: -80,
  },
  band2: {
    position: 'absolute', width: 350, height: 1600,
    backgroundColor: 'rgba(255,255,255,0.03)',
    transform: [{ rotate: '32deg' }], top: -300, left: 230,
  },
  band3: {
    position: 'absolute', width: 350, height: 1600,
    backgroundColor: 'rgba(255,255,255,0.025)',
    transform: [{ rotate: '32deg' }], top: -100, left: 540,
  },

  center: { alignItems: 'center' },
  tagline: { fontSize: 15, color: 'rgba(255,255,255,0.55)', letterSpacing: 0.5, marginTop: 18 },

  loader: { position: 'absolute', bottom: 80 },
});