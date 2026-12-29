// NUEVO (APP-AVO-041 / 042): bandeja de notificaciones dentro de la app
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Image, RefreshControl, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';   // CORREGIDO: respeta barra de estado y botones de Android
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../../constants';
import { notificacionService } from '../../services/notificacionService';
import { getAvatarSource } from '../../utils/avatars';
import { actualizarBadge } from '../../utils/pushNotifications';
import { usuarioService } from '../../services/usuarioService';
import { deporteActivo, guardarDeporteActivo } from '../../utils/deporteActivo';

// Nombre (traducido) de cada deporte, para guardarlo como entorno activo
const CLAVE_DEPORTE = {
  DEPORTE_FRONTON: 'deportes.fronton',
  DEPORTE_TENIS:   'deportes.tenis',
  DEPORTE_PADEL:   'deportes.padel',
};

// Ícono por tipo (los tipos vienen del backend y no se traducen; solo su texto)
const ICONO = {
  RESULTADO_POR_CONFIRMAR: 'alert-circle',
  RESULTADO_CONFIRMADO:    'checkmark-circle',
  RESULTADO_AMIGO:         'trophy',
  NUEVO_SEGUIDOR:          'eye',
  // NUEVO (07)
  RETO_RECIBIDO:           'flash',
  RETO_DIRECTO:            'flash',
  RETO_ACEPTADO:           'calendar',
  PARTIDO_AMIGO:           'calendar',
  PARTIDO_EN_VIVO:         'radio',
  INSCRIPCION_ACTIVA:      'checkmark-done',
  INSCRIPCION_RECHAZADA:   'close-circle',
  // NUEVO (08)
  JUGADOR_RETIRADO:        'exit',
  SUSTITUTO_INVITACION:    'person-add',
  SUSTITUTO_ACEPTADO:      'people',
  SUSTITUTO_RECHAZADO:     'person-remove',
  VIVO_DELEGADO:           'radio',
  PARTIDO_NO_JUGADO:       'time-outline',
};

function tiempoRelativo(fecha, t) {
  if (!fecha) return '';
  const d = new Date(String(fecha).replace(' ', 'T'));
  const min = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  if (min < 1) return t('notif.tiempo.ahora');
  if (min < 60) return t('notif.tiempo.minutos', { n: min });
  const h = Math.floor(min / 60);
  if (h < 24) return t('notif.tiempo.horas', { n: h });
  return t('notif.tiempo.dias', { n: Math.floor(h / 24) });
}

function FilaNotificacion({ item, onPress }) {
  const { t } = useTranslation();
  const noLeida = Number(item.leida ?? 0) === 0;
  const nombre = item.actor_nombre ? String(item.actor_nombre).split(' ')[0] : null;
  const texto = nombre
    ? t(`notif.tipos.${item.tipo}`, { nombre, defaultValue: t('notif.generica') })
    : t(`notif.tiposSinNombre.${item.tipo}`, { defaultValue: t('notif.generica') });

  return (
    <TouchableOpacity style={[styles.fila, noLeida && styles.filaNoLeida]} onPress={() => onPress(item)} activeOpacity={0.75}>
      <View>
        <Image source={getAvatarSource(item.actor_foto)} style={styles.avatar} />
        <View style={styles.iconoTipo}>
          <Ionicons name={ICONO[item.tipo] ?? 'notifications'} size={14} color={colors.primary} />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.texto, noLeida && styles.textoNoLeido]}>{texto}</Text>
        <Text style={styles.tiempo}>{tiempoRelativo(item.fecha_creacion, t)}</Text>
      </View>
      {noLeida && <View style={styles.punto} />}
    </TouchableOpacity>
  );
}

export function NotificacionesScreen({ navigation, route }) {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const res = await notificacionService.listar(50);
      setItems(Array.isArray(res) ? res : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const hayNoLeidas = items.some(i => Number(i.leida ?? 0) === 0);

  // APP-AVO-078: al tocar un aviso push, la app abre directo esa notificación
  const abrirId = route?.params?.abrirId ?? null;
  const abiertoAuto = useRef(null);
  useEffect(() => {
    if (!abrirId || loading || String(abiertoAuto.current) === String(abrirId)) return;
    const item = items.find(i => String(i.id_notificacion) === String(abrirId));
    if (item) {
      abiertoAuto.current = abrirId;
      abrir(item);
    }
  }, [abrirId, items, loading]);

  async function marcarTodas() {
    setItems(prev => prev.map(i => ({ ...i, leida: 1 })));
    actualizarBadge(0);
    await notificacionService.marcarLeidas().catch(() => {});
  }

  async function abrir(item) {
    if (Number(item.leida ?? 0) === 0) {
      setItems(prev => prev.map(i => (i.id_notificacion === item.id_notificacion ? { ...i, leida: 1 } : i)));
      notificacionService.marcarLeidas(item.id_notificacion).catch(() => {});
    }

    // NUEVO (10): invitaciones de un partido que ya no se juega → se avisa sin abrirlo
    const cerrado = ['ESTADO_CANCELADO', 'ESTADO_FINALIZADO', 'ESTADO_NO_JUGADO'].includes(item.estado_partido_codigo);
    const esInvitacion = ['SUSTITUTO_INVITACION', 'RETO_RECIBIDO', 'RETO_DIRECTO'].includes(item.tipo);
    const retoJugado = item.tipo !== 'SUSTITUTO_INVITACION' && item.estado_partido_codigo === 'ESTADO_FINALIZADO';
    if (esInvitacion && cerrado && !retoJugado) {
      Alert.alert(t('notif.noDisponibleTitulo'), t(`notif.noDisponible.${item.estado_partido_codigo}`));
      return;
    }

    // APP-AVO-078: si el partido es de otro deporte, la notificación llega igual y al abrirla se
    // cambia al entorno de ese deporte (cada deporte mantiene su propio mundo) y luego se abre el partido
    const idDeporte = Number(item.id_deporte_partido ?? 0);
    const cambiaDeporte = idDeporte > 0 && idDeporte !== Number(deporteActivo());
    if (cambiaDeporte) {
      const clave = CLAVE_DEPORTE[item.deporte_codigo];
      await guardarDeporteActivo(idDeporte, clave ? t(clave) : null);
      usuarioService.marcarDeporteUso(idDeporte).catch(() => {});
    }
    const ir = (pantalla, params) => {
      if (!cambiaDeporte) { navigation.navigate(pantalla, params); return; }
      // Cambió el entorno: se reinicia la pila para que todas las pantallas carguen los datos de ese deporte
      navigation.reset(pantalla === 'MainTabs'
        ? { index: 0, routes: [{ name: 'MainTabs', params }] }
        : { index: 1, routes: [{ name: 'MainTabs' }, { name: pantalla, params }] });
    };

    switch (item.tipo) {
      case 'RESULTADO_POR_CONFIRMAR':
        // Se confirma desde el partido, en la pestaña Partidos
        ir('MainTabs', { screen: 'Partidos' });
        break;
      case 'RESULTADO_CONFIRMADO':
      case 'RESULTADO_AMIGO':
        if (item.id_partido) ir('DetalleResultado', { match: { id_partido: item.id_partido } });
        break;
      // NUEVO (07): retos → Mis solicitudes (si siguen pendientes) o el partido
      case 'RETO_RECIBIDO':
      case 'RETO_DIRECTO':
        if (['ESTADO_BUSCANDO', 'ESTADO_PENDIENTE'].includes(item.estado_partido_codigo)) {
          ir('MisSolicitudes');
        } else if (item.id_partido) {
          ir('DetallePartido', { partido: { id_partido: item.id_partido } });
        }
        break;
      case 'RETO_ACEPTADO':
        if (item.id_partido) ir('DetallePartido', { partido: { id_partido: item.id_partido } });
        break;
      case 'PARTIDO_AMIGO':
      case 'PARTIDO_EN_VIVO':
        if (item.id_partido) ir('PartidoEnVivo', { idPartido: item.id_partido });
        break;
      // NUEVO (08)
      case 'JUGADOR_RETIRADO':
      case 'SUSTITUTO_INVITACION':
      case 'SUSTITUTO_ACEPTADO':
      case 'SUSTITUTO_RECHAZADO':
        if (item.id_partido) ir('DetallePartido', { partido: { id_partido: item.id_partido } });
        break;
      case 'VIVO_DELEGADO':
        if (item.id_partido) ir('PartidoEnVivo', { idPartido: item.id_partido });
        break;
      case 'PARTIDO_NO_JUGADO':
        if (item.id_partido) ir('DetallePartido', { partido: { id_partido: item.id_partido } });
        break;
      case 'INSCRIPCION_ACTIVA':
      case 'INSCRIPCION_RECHAZADA':
        ir('MainTabs', { screen: 'Ranking' });
        break;
      case 'NUEVO_SEGUIDOR':
        if (item.id_actor) {
          ir('PlayerProfile', {
            player: { id_usuario: item.id_actor, nombre: item.actor_nombre, avatar: item.actor_foto },
          });
        }
        break;
      default:
        break;
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('notif.titulo')}</Text>
        {hayNoLeidas ? (
          <TouchableOpacity onPress={marcarTodas} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="checkmark-done" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        ) : <View style={{ width: 24 }} />}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => String(i.id_notificacion)}
          renderItem={({ item }) => <FilaNotificacion item={item} onPress={abrir} />}
          contentContainerStyle={items.length === 0 ? { flex: 1 } : { paddingBottom: 32 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); cargar(); }} tintColor={colors.accent} />
          }
          ListEmptyComponent={
            <View style={styles.vacio}>
              <Ionicons name="notifications-off-outline" size={48} color={colors.textSecondary} />
              <Text style={styles.vacioText}>{t('notif.vacio')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12,
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: colors.textPrimary },

  fila: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  filaNoLeida: { backgroundColor: colors.surface },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#ccc' },
  iconoTipo: {
    position: 'absolute', right: -4, bottom: -4,
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: colors.background,
  },
  texto: { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  textoNoLeido: { fontWeight: '700' },
  tiempo: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
  punto: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },

  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  vacioText: { fontSize: 15, color: colors.textSecondary },
});
