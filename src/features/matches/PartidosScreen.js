import React, { useState, useCallback, useEffect, useMemo } from 'react';
import * as SecureStore from 'expo-secure-store';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';   // CORREGIDO: respeta barra de estado y botones de Android
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { colors } from '../../constants';
import { SharedHeader, HEADER_BG } from '../../components/common/SharedHeader';
import { TABS } from '../../data/partidosData';
import { partidoService } from '../../services/partidoService';
import { useMixtos } from '../../utils/useMixtos';
import { useUsuario } from '../../hooks/useUsuario';

const AVATARES_LOCALES = {
  avatar_general:     require('../../../assets/avatar_general.png'),
  avatar_masculino_1: require('../../../assets/avatar_masculino_1.png'),
  avatar_masculino_2: require('../../../assets/avatar_masculino_2.png'),
  avatar_masculino_3: require('../../../assets/avatar_masculino_3.png'),
  avatar_femenino_1:  require('../../../assets/avatar_femenino_1.png'),
  avatar_femenino_2:  require('../../../assets/avatar_femenino_2.png'),
  avatar_femenino_3:  require('../../../assets/avatar_femenino_3.png'),
};

// NUEVO (idiomas): valor interno de cada pestaña -> clave del texto visible
const CLAVE_TAB = { 'Partidos': 'partidos.tabs.partidos', 'Clases': 'partidos.tabs.clases' };

// NUEVO (idiomas): estados que llegan de la base (en español) -> clave de traducción.
// Solo cambia el texto; los colores se siguen calculando con el valor original.
const CLAVE_ESTADO = {
  'pendiente': 'estados.pendiente', 'confirmado': 'estados.confirmado', 'finalizado': 'estados.finalizado',
  'cancelado': 'estados.cancelado', 'buscando oponente': 'estados.buscandoOponente',
  'no jugado': 'estados.noJugado',   // NUEVO (10)
  'solicitada': 'estados.solicitada', 'aceptada': 'estados.aceptada',
  'completada': 'estados.completada', 'rechazada': 'estados.rechazada',
};

function fuenteAvatar(foto) {
  if (foto && (foto.startsWith('http://') || foto.startsWith('https://'))) return { uri: foto };
  if (foto && AVATARES_LOCALES[foto]) return AVATARES_LOCALES[foto];
  // También acepta el nombre con extensión (ej. 'avatar_general.png')
  const sinExt = foto ? String(foto).replace(/\.png$/i, '') : null;
  if (sinExt && AVATARES_LOCALES[sinExt]) return AVATARES_LOCALES[sinExt];
  return AVATARES_LOCALES.avatar_general;
}

function formatSectionDate(dateStr) {
  if (!dateStr) return i18n.t('partidos.sinFecha');
  const d = new Date(dateStr);
  const days = i18n.t('fechas.diasCortos', { returnObjects: true });
  const months = i18n.t('fechas.mesesAbrev', { returnObjects: true });
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}, ${d.getFullYear()}`;
}

function groupByDate(items) {
  const map = {};
  items.forEach(item => {
    const key = item.fecha_partido ?? 'Sin fecha';
    if (!map[key]) map[key] = { section: formatSectionDate(item.fecha_partido), items: [] };
    map[key].items.push(item);
  });
  return Object.values(map);
}

// NUEVO: tipo de partido según los datos de sp_gestion_listar_encuentros
function tipoDePartido(item) {
  if (item.categoria_tab === 'CLASE') return { clave: 'CLASE' };
  const esLiga = Number(item.es_liga ?? 0) === 1 || item.id_liga != null;
  if (esLiga) return { clave: 'LIGA', texto: item.nombre_liga ?? i18n.t('partidos.partidoLiga') };
  const codigo = item.tipo_reto_codigo ?? '';
  const nombre = String(item.tipo_reto ?? '').toLowerCase();
  if (codigo === 'TIPO_RANKEADO' || nombre.includes('rank')) return { clave: 'RANKEADO', texto: i18n.t('partidos.rankeado') };
  // NUEVO: dobles
  if (Number(item.es_dobles ?? 0) === 1) return { clave: 'AMISTOSO', texto: i18n.t('partidos.amistosoDobles'), dobles: true };
  return { clave: 'AMISTOSO', texto: i18n.t('partidos.amistoso') };
}

function TipoChip({ tipo, numSets, mixto }) {
  const { t } = useTranslation();
  if (tipo.clave === 'CLASE') return null;
  const sets = Number(numSets) === 3 ? t('partidos.sets3') : Number(numSets) === 5 ? t('partidos.sets5') : null;

  if (tipo.clave === 'LIGA') {
    return (
      <View style={[styles.tipoChip, styles.tipoChipLiga]}>
        <Ionicons name="trophy" size={11} color={colors.accent} />
        <Text style={[styles.tipoChipText, styles.tipoChipTextLiga]} numberOfLines={1}>{tipo.texto}</Text>
      </View>
    );
  }
  return (
    <View style={styles.tipoChip}>
      <Ionicons name={tipo.clave === 'RANKEADO' ? 'ribbon-outline' : tipo.dobles ? 'people-outline' : 'happy-outline'} size={11} color={colors.textSecondary} />
      <Text style={styles.tipoChipText} numberOfLines={1}>
        {tipo.texto}{mixto ? ` · ${t('partidos.mixto')}` : ''}{sets ? ` · ${sets}` : ''}
      </Text>
    </View>
  );
}

function AppointmentCard({ item, onPress, mixto }) {
  const { t } = useTranslation();
  const esClase     = item.categoria_tab === 'CLASE';
  const tipo        = tipoDePartido(item);
  const nombreRival = item.nombre_rival ?? item.rival ?? item.participante ?? null;
  const fotoRival   = item.foto_perfil_url_rival ?? item.foto_rival ?? item.foto_perfil_url ?? null;
  const rankingRival = item.ranking_rival ?? item.ranking ?? null;
  const tieneNotif  = item.tiene_mensajes_nuevos === 1 || item.tiene_mensajes_nuevos === true;

  // Lógica de estado y colores
  const valorEstado = item.estado ?? item.estado_partido ?? 'Pendiente';
  const estadoStr = String(valorEstado);

  let statusBg = '#FFF3E0'; // Naranja claro (Pendiente por defecto)
  let statusTxt = '#E65100';

  const st = estadoStr.toLowerCase();

  if (st.includes('confirmado') || st.includes('aceptad') || st === '2') {
    statusBg = '#E3F2FD'; statusTxt = '#1565C0'; // Azul
  } else if (st.includes('finalizad') || st.includes('completad') || st === '3') {
    statusBg = '#E8F5E9'; statusTxt = '#2E7D32'; // Verde
  } else if (st.includes('no jugado')) {
    statusBg = '#ECEFF1'; statusTxt = '#546E7A'; // Gris: nadie jugó ni colocó resultado
  } else if (st.includes('cancelad') || st.includes('rechazad') || st === '4') {
    statusBg = '#FFEBEE'; statusTxt = '#C62828'; // Rojo
  }

  let etiquetaVisual = estadoStr;
  if (estadoStr === '1') etiquetaVisual = 'Pendiente';
  if (estadoStr === '2') etiquetaVisual = 'Confirmado';
  if (estadoStr === '3') etiquetaVisual = 'Finalizado';
  if (estadoStr === '4') etiquetaVisual = 'Cancelado';
  // NUEVO (idiomas): texto del estado en el idioma elegido (si no se reconoce, se muestra tal cual)
  const claveEstado = CLAVE_ESTADO[etiquetaVisual.trim().toLowerCase()];
  const etiquetaTraducida = claveEstado ? t(claveEstado) : etiquetaVisual;

  return (
    <TouchableOpacity
      style={[styles.card, tipo.clave === 'LIGA' && styles.cardLiga]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      {/* Icono de clase o Avatar de rival */}
      {esClase ? (
        <View style={styles.cardIconWrap}>
          <Ionicons name="school-outline" size={26} color={colors.accent} />
        </View>
      ) : (
        <Image source={fuenteAvatar(fotoRival)} style={styles.cardAvatar} />
      )}

      <View style={styles.cardInfo}>
        {/* NUEVO: tipo de partido */}
        <TipoChip tipo={tipo} numSets={item.num_sets} mixto={mixto} />

        {/* Cabecera Info: Nombre + Badge Estado */}
        <View style={styles.cardHeaderInfo}>
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text style={styles.cardName} numberOfLines={1}>
                {nombreRival ?? (esClase ? t('partidos.clase') : t('partidos.buscandoRival'))}
              </Text>
              {rankingRival != null && (
                <View style={styles.rankRow}>
                  <Ionicons name="trophy" size={11} color={colors.textPrimary} />
                  <Text style={styles.cardRanking}> {rankingRival}</Text>
                </View>
              )}
            </View>
            <Text style={styles.cardClub} numberOfLines={1}>{item.lugar ?? item.nombre_cancha ?? ''}</Text>
          </View>

          {/* Badge de estado */}
          <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
            <Text style={[styles.statusText, { color: statusTxt }]}>{etiquetaTraducida}</Text>
          </View>
        </View>

        {/* Fecha + hora */}
        <View style={styles.cardDateRow}>
          <Ionicons name="calendar-outline" size={12} color={colors.textSecondary} />
          <Text style={styles.cardMeta}> {formatSectionDate(item.fecha_partido)}</Text>
          <Text style={{ width: 8 }} />
          <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
          <Text style={styles.cardMeta}> {String(item.hora_partido ?? '').substring(0, 5)}</Text>
        </View>
      </View>

      {/* Punto rojo de notificación */}
      {tieneNotif && <View style={styles.notifDot} />}
    </TouchableOpacity>
  );
}

function Section({ data, onPressItem, mixtos }) {
  return (
    <>
      {data.map((section) => (
        <View key={section.section}>
          <Text style={styles.sectionLabel}>{section.section}</Text>
          {section.items.map((item, i) => (
            <AppointmentCard
              key={`${item.categoria_tab}-${item.id_encuentro ?? i}`}
              item={item}
              mixto={!!mixtos?.has(Number(item.id_partido ?? item.id_encuentro ?? item.id))}
              onPress={onPressItem ? () => onPressItem(item) : null}
            />
          ))}
        </View>
      ))}
    </>
  );
}

export function PartidosScreen({ navigation }) {
  const { t, i18n: i18nHook } = useTranslation();   // NUEVO: idiomas
  const usuario = useUsuario();
  const [activeTab, setActiveTab] = useState('Partidos');
  const [rawItems, setRawItems] = useState([]);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const mixtos = useMixtos(rawItems.filter(r => r.categoria_tab === 'PARTIDO'));   // dobles con ambos géneros

  useEffect(() => {
    SecureStore.getItemAsync('id_usuario').then(id => setUserId(Number(id)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      partidoService.listarMisPartidos()
        .then(res => setRawItems(Array.isArray(res) && res.length ? res : []))
        .catch(() => setRawItems([]))
        .finally(() => setLoading(false));
    }, [])
  );

  // i18nHook.language en las dependencias: al cambiar de idioma se rehacen las fechas de sección
  const partidos = useMemo(
    () => groupByDate(rawItems.filter(r => r.categoria_tab === 'PARTIDO')),
    [rawItems, i18nHook.language]
  );

  // Clases SOLICITADAS: solo visibles para el alumno que la pidió.
  // Clases RECHAZADAS: nunca visibles en el tab (el alumno no ve el rechazo aquí).
  const clases = useMemo(() => {
    const filtered = rawItems.filter(r => {
      if (r.categoria_tab !== 'CLASE') return false;
      const estado = String(r.estado ?? '').toLowerCase();
      if (estado.includes('rechazad')) return false;
      if (estado.includes('solicitad')) {
        return userId !== null && Number(r.id_alumno_clase) === userId;
      }
      return true;
    });
    return groupByDate(filtered);
  }, [rawItems, userId, i18nHook.language]);

  const currentData = activeTab === 'Partidos' ? partidos : clases;
  const tituloTab = (tab) => (CLAVE_TAB[tab] ? t(CLAVE_TAB[tab]) : tab);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <SharedHeader
        nombre={usuario?.nombre}
        deporte={usuario?.deporte}
        ranking={usuario?.ranking}
        calificacion={usuario?.calificacion}
        nivel={usuario?.nivel}
        puntos={usuario?.puntos}
        fotoPerfil={usuario?.foto_perfil_url}
      />
      <View style={styles.sheet}>
        <View style={styles.tabBar}>
          {TABS.map((tab) => (
            <TouchableOpacity key={tab} style={styles.tabItem} onPress={() => setActiveTab(tab)}>
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tituloTab(tab)}</Text>
              {activeTab === tab && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} style={{ paddingHorizontal: 20 }}>
          <View style={styles.titleRow}>
            <Text style={styles.pageTitle}>{tituloTab(activeTab)}</Text>
            <TouchableOpacity
              style={styles.solicitudesBtn}
              onPress={() => navigation.navigate('MisSolicitudes', {
                tipo: activeTab === 'Clases' ? 'clases' : 'partidos',
              })}
            >
              <Ionicons name="people-outline" size={16} color={colors.primary} />
              <Text style={styles.solicitudesBtnText}>{t('partidos.solicitudes')}</Text>
            </TouchableOpacity>
          </View>
          {loading ? (
            <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 40 }} />
          ) : currentData.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={48} color={colors.textSecondary} />
              <Text style={styles.emptyText}>
                {activeTab === 'Clases' ? t('partidos.sinClases') : t('partidos.sinPartidos')}
              </Text>
            </View>
          ) : (
            <Section
              mixtos={mixtos}
              data={currentData}
              onPressItem={(item) =>
                item.categoria_tab === 'CLASE'
                  ? navigation.navigate('DetalleClase', { clase: item })
                  : navigation.navigate('DetallePartido', { partido: item })
              }
            />
          )}
          <View style={{ height: 32 }} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: HEADER_BG },
  sheet: {
    flex: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 20,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 16, position: 'relative' },
  tabText: { fontSize: 16, fontWeight: '500', color: colors.textSecondary },
  tabTextActive: { color: colors.textPrimary, fontWeight: '600' },
  tabIndicator: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: 3, backgroundColor: colors.accent, borderRadius: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 12,
  },
  pageTitle: {
    fontSize: 22, fontWeight: 'bold', color: colors.textPrimary,
  },
  solicitudesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentLight,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  solicitudesBtnText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  sectionLabel: {
    fontSize: 15, fontWeight: 'bold', color: colors.textPrimary,
    marginTop: 8, marginBottom: 10,
  },
  card: {
    flexDirection: 'row', backgroundColor: colors.surface,
    borderRadius: 16, padding: 14, marginBottom: 12,
    alignItems: 'center', gap: 12,
  },
  // NUEVO: partidos de liga resaltados con borde amarillo
  cardLiga: { borderLeftWidth: 4, borderLeftColor: colors.accent, paddingLeft: 12 },
  cardAvatar: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: '#ccc',
  },
  cardIconWrap: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: colors.background,
    alignItems: 'center', justifyContent: 'center',
  },
  cardInfo: { flex: 1 },
  // NUEVO: etiqueta de tipo de partido
  tipoChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', maxWidth: '100%',
    backgroundColor: colors.background, borderRadius: 8,
    paddingHorizontal: 7, paddingVertical: 2, marginBottom: 5,
  },
  tipoChipLiga: { backgroundColor: colors.dark },
  tipoChipText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, flexShrink: 1 },
  tipoChipTextLiga: { color: '#FFFFFF' },
  cardHeaderInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start'
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 },
  cardName: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, flexShrink: 1 },
  rankRow: { flexDirection: 'row', alignItems: 'center' },
  cardRanking: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  cardClub: { fontSize: 13, color: colors.textSecondary, marginBottom: 5, fontStyle: 'italic' },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 8,
    marginTop: 2
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  cardDateRow: { flexDirection: 'row', alignItems: 'center' },
  cardMeta: { fontSize: 12, color: colors.textSecondary },
  notifDot: {
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: '#E53935',
    alignSelf: 'center',
  },
  emptyState: { alignItems: 'center', marginTop: 60, gap: 12 },
  emptyText: { fontSize: 15, color: colors.textSecondary },
});