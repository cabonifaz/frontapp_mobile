import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert, RefreshControl, Linking,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../../constants';
import { ligaService } from '../../services/ligaService';
import { getAvatarSource } from '../../utils/avatars';
import { SelectorAmigoModal } from '../../components/common/SelectorAmigoModal';
import {
  SponsorLogo, motivoBloqueo, formatMoneda, formatRangoFechas,
  formatFechaCorta, formatHora, formatPuntos, ligaFinalizada,
} from './ligaUtils';

// 'Tabla' / 'Partidos' / 'Reglas' son valores internos; el texto visible sale de liga.tabs.*
const TABS = ['Tabla', 'Partidos', 'Reglas'];

// Anchos de columna de la tabla (compartidos por cabecera y filas)
const COL = { pos: 22, num: 28, pts: 34, accion: 66 };

const PUNTAJE = [
  { resultado: '3-0', gana: '+3', pierde: '-3' },
  { resultado: '3-1', gana: '+2', pierde: '-2' },
  { resultado: '3-2', gana: '+1', pierde: '-1' },
];
// NUEVO (08): ligas al mejor de 3 (dobles)
const PUNTAJE_3 = [
  { resultado: '2-0', gana: '+3', pierde: '-3' },
  { resultado: '2-1', gana: '+2', pierde: '-2' },
];

// ── Inscripción ─────────────────────────────────────────────────────────────
function PanelInscripcion({ liga, inscribiendo, onInscribirse, onResponderEquipo }) {
  const { t } = useTranslation();
  const estado = liga.mi_estado_inscripcion;
  const esDobles = Number(liga.es_dobles ?? 0) === 1;
  const soyCapitan = Number(liga.soy_capitan ?? 0) === 1;
  const companero = String(liga.mi_companero_nombre ?? t('liga.tuCompanero')).split(' ')[0];

  // La liga terminó: ya no se inscribe ni se juega; solo se ve la tabla final y el podio
  if (ligaFinalizada(liga)) {
    return (
      <View style={styles.panel}>
        <Ionicons name="flag" size={24} color={colors.textPrimary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.panelTitulo}>{t('liga.finalizada')}</Text>
          <Text style={styles.panelTexto}>{t('liga.finalizadaTexto')}</Text>
        </View>
      </View>
    );
  }

  // NUEVO: equipo esperando que el compañero acepte
  if (estado === 'INSC_PENDIENTE_COMPANERO') {
    if (soyCapitan) {
      return (
        <View style={styles.panel}>
          <Ionicons name="hourglass-outline" size={24} color={colors.textPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.panelTitulo}>{t('liga.esperandoA', { nombre: companero })}</Text>
            <Text style={styles.panelTexto}>{t('liga.companeroDebeAceptar')}</Text>
          </View>
        </View>
      );
    }
    return (
      <View style={[styles.panel, { flexDirection: 'column', alignItems: 'stretch' }]}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Ionicons name="people" size={24} color={colors.textPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.panelTitulo}>{t('liga.teInvitoEquipo', { nombre: companero })}</Text>
            <Text style={styles.panelTexto}>
              {Number(liga.cuota_inscripcion ?? 0) > 0
                ? t('liga.inscripcionPorEquipo', { monto: formatMoneda(liga.cuota_inscripcion, liga.moneda) })
                : t('liga.inscripcionGratis')}
            </Text>
          </View>
        </View>
        <View style={styles.panelAcciones}>
          <TouchableOpacity style={styles.panelRechazar} onPress={() => onResponderEquipo(false)} disabled={inscribiendo}>
            <Text style={styles.panelRechazarText}>{t('liga.rechazar')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.panelAceptar} onPress={() => onResponderEquipo(true)} disabled={inscribiendo}>
            {inscribiendo
              ? <ActivityIndicator size="small" color={colors.primary} />
              : <Text style={styles.panelAceptarText}>{t('liga.aceptar')}</Text>}
          </TouchableOpacity>
        </View>
      </View>
    );
  }
  const nivel = liga.mi_nivel;
  const fueraDeNivel = nivel != null && (nivel < liga.nivel_min || nivel > liga.nivel_max);
  const abierta = ['LIGA_INSCRIPCION_ABIERTA', 'LIGA_EN_CURSO'].includes(liga.estado_liga);

  if (estado === 'INSC_ACTIVA') {
    return (
      <View style={[styles.panel, styles.panelActivo]}>
        <View style={styles.panelPos}>
          <Text style={styles.panelPosNum}>{liga.mi_posicion ?? '-'}°</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.panelTitulo}>{esDobles ? t('liga.tuEquipoCon', { nombre: companero }) : t('liga.estasInscrito')}</Text>
          <Text style={styles.panelTexto}>
            {esDobles
              ? t('liga.llevanPuntos', { pts: liga.mis_puntos ?? 0 })
              : t('liga.llevasPuntos', { pts: liga.mis_puntos ?? 0 })}
          </Text>
        </View>
      </View>
    );
  }

  if (estado === 'INSC_PENDIENTE_PAGO') {
    return (
      <View style={styles.panel}>
        <Ionicons name="time-outline" size={24} color={colors.textPrimary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.panelTitulo}>{t('liga.pagoValidacion')}</Text>
          <Text style={styles.panelTexto}>
            {esDobles
              ? t('liga.pagoEquipo', { nombre: companero, monto: formatMoneda(liga.cuota_inscripcion, liga.moneda) })
              : t('liga.pagoSingles', { monto: formatMoneda(liga.cuota_inscripcion, liga.moneda) })}
          </Text>
          {liga.instrucciones_pago ? (
            <Text style={styles.panelInstrucciones}>{liga.instrucciones_pago}</Text>
          ) : null}
        </View>
      </View>
    );
  }

  if (!abierta) {
    return (
      <View style={styles.panel}>
        <Ionicons name="lock-closed-outline" size={22} color={colors.textSecondary} />
        <Text style={[styles.panelTexto, { flex: 1 }]}>{t('liga.noAbiertas')}</Text>
      </View>
    );
  }

  if (fueraDeNivel) {
    return (
      <View style={styles.panel}>
        <Ionicons name="lock-closed-outline" size={22} color={colors.textSecondary} />
        <Text style={[styles.panelTexto, { flex: 1 }]}>
          {t('liga.fueraNivel', { min: liga.nivel_min, max: liga.nivel_max, nivel })}
        </Text>
      </View>
    );
  }

  return (
    <TouchableOpacity style={styles.inscribirBtn} onPress={onInscribirse} disabled={inscribiendo} activeOpacity={0.85}>
      {inscribiendo ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <>
          <Ionicons name={esDobles ? 'people' : 'person-add'} size={18} color={colors.primary} />
          <Text style={styles.inscribirText}>
            {esDobles ? t('liga.inscribirEquipo') : t('liga.inscribirme')} · {formatMoneda(liga.cuota_inscripcion, liga.moneda)}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

// ── Tab Tabla ───────────────────────────────────────────────────────────────
function FilaJugador({ fila, onPerfil, onRetar, finalizada }) {
  const { t } = useTranslation();
  const esYo = Number(fila.es_yo) === 1;
  const motivo = motivoBloqueo(fila.motivo_bloqueo);   // textos ya traducidos
  const puedeRetar = !finalizada && fila.motivo_bloqueo === 'OK';

  return (
    <View style={[styles.fila, esYo && styles.filaYo]}>
      <Text style={[styles.filaPos, fila.posicion <= 3 && styles.filaPosTop]}>{fila.posicion}</Text>
      <TouchableOpacity style={styles.filaJugador} onPress={onPerfil} activeOpacity={0.7}>
        {Number(fila.es_equipo ?? 0) === 1 ? (
          <View style={styles.filaPareja}>
            <Image source={getAvatarSource(fila.foto_perfil_url)} style={[styles.filaParejaAvatar, { left: 0, top: 0 }]} />
            <Image source={getAvatarSource(fila.foto_companero)} style={[styles.filaParejaAvatar, { right: 0, bottom: 0 }]} />
          </View>
        ) : (
          <Image source={getAvatarSource(fila.foto_perfil_url)} style={styles.filaAvatar} />
        )}
        <Text style={styles.filaNombre} numberOfLines={2}>{fila.nombre_completo}</Text>
      </TouchableOpacity>
      <Text style={styles.filaNum}>{fila.partidos_jugados ?? 0}</Text>
      <Text style={styles.filaNum}>{fila.partidos_ganados ?? 0}</Text>
      <Text style={styles.filaPts}>{fila.puntos}</Text>
      <View style={styles.filaAccion}>
        {puedeRetar ? (
          <TouchableOpacity style={styles.retarBtn} onPress={onRetar}>
            <Text style={styles.retarText}>{t('liga.retar')}</Text>
          </TouchableOpacity>
        ) : esYo ? (
          <Text style={styles.tuText}>{t('liga.tu')}</Text>
        ) : finalizada ? null : (
          <TouchableOpacity
            style={styles.bloqueado}
            onPress={() => motivo.largo && Alert.alert(motivo.corto ?? t('motivos.noDisponible'), motivo.largo)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="lock-closed" size={13} color={colors.textSecondary} />
            <Text style={styles.bloqueadoText} numberOfLines={2}>{motivo.corto}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// Podio final: 1°, 2° y 3° según la tabla (el 1° al centro y más alto)
const MEDALLA = { 1: '#F5B700', 2: '#AEB6BF', 3: '#CD7F32' };
const ALTO_PODIO = { 1: 90, 2: 66, 3: 50 };

function Podio({ tabla }) {
  const { t } = useTranslation();
  const top = [...tabla].sort((a, b) => Number(a.posicion) - Number(b.posicion)).slice(0, 3);
  if (!top.length) return null;
  const orden = [top[1], top[0], top[2]].filter(Boolean);   // visual: 2°, 1°, 3°
  return (
    <View style={styles.podio}>
      <Text style={styles.podioTitulo}>{t('liga.podio')}</Text>
      <View style={styles.podioFila}>
        {orden.map(f => {
          const pos = Number(f.posicion);
          return (
            <View key={f.id_usuario} style={styles.podioCol}>
              <Image source={getAvatarSource(f.foto_perfil_url)} style={[styles.podioAvatar, { borderColor: MEDALLA[pos] ?? '#DDD' }]} />
              <Text style={styles.podioNombre} numberOfLines={2}>{f.nombre_completo}</Text>
              <Text style={styles.podioPts}>{f.puntos} {t('liga.pts')}</Text>
              <View style={[styles.podioBloque, { height: ALTO_PODIO[pos] ?? 44, backgroundColor: MEDALLA[pos] ?? '#DDD' }]}>
                <Text style={styles.podioPos}>{pos}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function TabTabla({ tabla, liga, navigation }) {
  const { t } = useTranslation();
  const finalizada = ligaFinalizada(liga);
  if (!tabla.length) {
    return (
      <View style={styles.vacio}>
        <Ionicons name="podium-outline" size={40} color={colors.textSecondary} />
        <Text style={styles.vacioText}>
          {Number(liga.es_dobles ?? 0) === 1 ? t('liga.sinEquipos') : t('liga.sinJugadores')}
        </Text>
      </View>
    );
  }

  return (
    <View>
      {finalizada && <Podio tabla={tabla} />}
      <View style={styles.tablaHeader}>
        <Text style={[styles.thText, { width: COL.pos }]}>#</Text>
        <Text style={[styles.thText, { flex: 1 }]}>{Number(liga.es_dobles ?? 0) === 1 ? t('liga.equipo') : t('liga.jugador')}</Text>
        <Text style={[styles.thText, styles.thNum, { width: COL.num }]}>{t('liga.pj')}</Text>
        <Text style={[styles.thText, styles.thNum, { width: COL.num }]}>{t('liga.pg')}</Text>
        <Text style={[styles.thText, styles.thNum, { width: COL.pts }]}>{t('liga.pts')}</Text>
        <View style={{ width: COL.accion }} />
      </View>
      {tabla.map(f => (
        <FilaJugador
          key={f.id_usuario}
          fila={f}
          finalizada={finalizada}
          onPerfil={() => navigation.navigate('PlayerProfile', {
            player: {
              nombre: f.nombre_completo,
              avatar: f.foto_perfil_url,
              id_usuario: f.id_usuario,
            },
          })}
          onRetar={() => navigation.navigate('CrearPartido', {
            tipo: 'Liga',
            liga: {
              id_liga: liga.id_liga,
              nombre_oficial: liga.nombre_oficial,
              fecha_inicio: liga.fecha_inicio,
              fecha_fin: liga.fecha_fin,
            },
            rival: {
              id_usuario: f.id_usuario,
              nombre_completo: f.nombre_completo,
              foto_perfil_url: f.foto_perfil_url,
              posicion: f.posicion,
              puntos: f.puntos,
            },
          })}
        />
      ))}
      <Text style={styles.leyenda}>{t('liga.leyenda')}</Text>
    </View>
  );
}

// ── Tab Partidos ────────────────────────────────────────────────────────────
function JugadorResultado({ nombre, foto, foto2, esEquipo, sets, puntos, ganador }) {
  return (
    <View style={styles.pjRow}>
      {esEquipo ? (
        <View style={styles.filaPareja}>
          <Image source={getAvatarSource(foto)} style={[styles.filaParejaAvatar, { left: 0, top: 0 }]} />
          <Image source={getAvatarSource(foto2)} style={[styles.filaParejaAvatar, { right: 0, bottom: 0 }]} />
        </View>
      ) : (
        <Image source={getAvatarSource(foto)} style={styles.pjAvatar} />
      )}
      <Text style={[styles.pjNombre, ganador && styles.pjGanador]} numberOfLines={1}>{nombre}</Text>
      {puntos != null && (
        <Text style={[styles.pjPuntos, puntos > 0 ? styles.pjPuntosMas : styles.pjPuntosMenos]}>
          {formatPuntos(puntos)}
        </Text>
      )}
      <View style={[styles.pjSets, ganador && styles.pjSetsGanador]}>
        <Text style={[styles.pjSetsText, ganador && { color: colors.primary }]}>{sets ?? '-'}</Text>
      </View>
    </View>
  );
}

function TabPartidos({ partidos }) {
  const { t } = useTranslation();
  if (!partidos.length) {
    return (
      <View style={styles.vacio}>
        <Ionicons name="tennisball-outline" size={40} color={colors.textSecondary} />
        <Text style={styles.vacioText}>{t('liga.sinPartidos')}</Text>
      </View>
    );
  }
  return (
    <View>
      {partidos.map(p => {
        const finalizado = p.estado_codigo === 'ESTADO_FINALIZADO';
        const s1 = p.sets_jugador1;
        const s2 = p.sets_jugador2;
        return (
          <View key={p.id_partido} style={styles.partidoCard}>
            <View style={styles.partidoHead}>
              <Text style={styles.partidoFecha}>
                {formatFechaCorta(p.fecha_partido)} · {formatHora(p.hora_partido)} · {p.nombre_cancha}
              </Text>
              <View style={[styles.estadoChip, finalizado ? styles.estadoFin : styles.estadoProg]}>
                <Text style={styles.estadoChipText}>{finalizado ? t('liga.finalizado') : t('liga.porJugar')}</Text>
              </View>
            </View>
            <JugadorResultado
              nombre={p.jugador1}
              foto={p.foto_jugador1}
              foto2={p.foto_jugador1_companero}
              esEquipo={Number(p.es_equipo ?? 0) === 1}
              sets={finalizado ? s1 : null}
              puntos={p.puntos_jugador1}
              ganador={finalizado && s1 > s2}
            />
            <JugadorResultado
              nombre={p.jugador2}
              foto={p.foto_jugador2}
              foto2={p.foto_jugador2_companero}
              esEquipo={Number(p.es_equipo ?? 0) === 1}
              sets={finalizado ? s2 : null}
              puntos={p.puntos_jugador2}
              ganador={finalizado && s2 > s1}
            />
          </View>
        );
      })}
    </View>
  );
}

// ── Tab Reglas ──────────────────────────────────────────────────────────────
function TabReglas({ liga }) {
  const { t } = useTranslation();
  const d = Number(liga.es_dobles ?? 0) === 1;
  return (
    <View>
      <Text style={styles.reglaTitulo}>{t('liga.puntajePartido')}</Text>
      <View style={styles.puntajeTabla}>
        <View style={[styles.puntajeFila, styles.puntajeHeader]}>
          <Text style={styles.puntajeTh}>{t('liga.resultado')}</Text>
          <Text style={styles.puntajeTh}>{t('liga.ganador')}</Text>
          <Text style={styles.puntajeTh}>{t('liga.perdedor')}</Text>
        </View>
        {(Number(liga.num_sets) === 3 ? PUNTAJE_3 : PUNTAJE).map(r => (
          <View key={r.resultado} style={styles.puntajeFila}>
            <Text style={styles.puntajeCelda}>{r.resultado}</Text>
            <Text style={[styles.puntajeCelda, styles.pjPuntosMas]}>{r.gana}</Text>
            <Text style={[styles.puntajeCelda, styles.pjPuntosMenos]}>{r.pierde}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.reglaTitulo}>{t('liga.comoFunciona')}</Text>
      {[
        t('liga.regla0'),
        d
          ? t('liga.reglaDobles', { min: liga.nivel_min, max: liga.nivel_max, sets: liga.num_sets ?? 5 })
          : t('liga.reglaSingles', { sets: liga.num_sets ?? 5 }),
        ...(d ? [t('liga.reglaRetoDobles')] : []),
        liga.max_diferencia_posiciones
          ? t(d ? 'liga.reglaRangoEquipos' : 'liga.reglaRangoJugadores', { n: liga.max_diferencia_posiciones })
          : t(d ? 'liga.reglaCualquierEquipo' : 'liga.reglaCualquierJugador'),
        t(d ? 'liga.reglaNoRepetirEquipo' : 'liga.reglaNoRepetirJugador'),
        t(d ? 'liga.reglaMinimoEquipos' : 'liga.reglaMinimoJugadores', { n: liga.minimo_jugadores }),
        t('liga.reglaResultado'),
      ].map((t, i) => (
        <View key={i} style={styles.reglaItem}>
          <View style={styles.reglaDot} />
          <Text style={styles.reglaTexto}>{t}</Text>
        </View>
      ))}

      <Text style={styles.reglaTitulo}>{t('liga.datosLiga')}</Text>
      <View style={styles.datosCard}>
        <Dato icon="calendar-outline" label={t('liga.fechas')} valor={formatRangoFechas(liga.fecha_inicio, liga.fecha_fin)} />
        <Dato icon="stats-chart-outline" label={t('liga.nivelRequerido')} valor={t('liga.nivelValor', { min: liga.nivel_min, max: liga.nivel_max })} />
        <Dato icon="people-outline" label={d ? t('liga.equipos') : t('liga.participantes')} valor={liga.cupo_maximo ? t('liga.maximo', { n: liga.cupo_maximo }) : t('liga.sinLimite')} />
        <Dato icon="person-outline" label={t('liga.minimoEmpezar')} valor={t(d ? 'liga.nEquipos' : 'liga.nJugadores', { n: liga.minimo_jugadores })} />
        <Dato icon="ticket-outline" label={t('liga.inscripcion')} valor={`${formatMoneda(liga.cuota_inscripcion, liga.moneda)}${d ? t('liga.porEquipo') : ''}`} />
        {liga.lugar ? <Dato icon="location-outline" label={t('liga.lugar')} valor={liga.lugar} /> : null}
        <Dato icon="trophy-outline" label={t('liga.premio')} valor={liga.premio ?? t('liga.porAnunciar')} ultimo />
      </View>
    </View>
  );
}

function Dato({ icon, label, valor, ultimo }) {
  return (
    <View style={[styles.datoRow, !ultimo && styles.datoBorde]}>
      <Ionicons name={icon} size={18} color={colors.textSecondary} />
      <Text style={styles.datoLabel}>{label}</Text>
      <Text style={styles.datoValor} numberOfLines={2}>{valor}</Text>
    </View>
  );
}

// ── Pantalla ────────────────────────────────────────────────────────────────
export function LigaDetalleScreen({ navigation, route }) {
  const { t } = useTranslation();   // NUEVO: idiomas
  const insets = useSafeAreaInsets();
  const idLiga = route?.params?.idLiga;
  const [liga, setLiga] = useState(null);
  const [tabla, setTabla] = useState([]);
  const [partidos, setPartidos] = useState([]);
  const [tab, setTab] = useState('Tabla');
  const [loading, setLoading] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [inscribiendo, setInscribiendo] = useState(false);
  const [showSelector, setShowSelector] = useState(false);   // NUEVO: elegir compañero

  const cargar = useCallback(async () => {
    const [rLiga, rTabla, rPartidos] = await Promise.allSettled([
      ligaService.detalle(idLiga),
      ligaService.tabla(idLiga),
      ligaService.partidos(idLiga),
    ]);
    if (rLiga.status === 'fulfilled') setLiga(rLiga.value);
    setTabla(rTabla.status === 'fulfilled' && Array.isArray(rTabla.value) ? rTabla.value : []);
    setPartidos(rPartidos.status === 'fulfilled' && Array.isArray(rPartidos.value) ? rPartidos.value : []);
    setLoading(false);
    setRefrescando(false);
  }, [idLiga]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  // NUEVO: dobles — inscribir equipo con un amigo
  function inscribirEquipo(amigo) {
    setShowSelector(false);
    const cuota = Number(liga.cuota_inscripcion ?? 0);
    const nombre = String(amigo.nombre_completo ?? '').split(' ')[0];
    const mensaje =
      t('liga.invitacionEquipoMensaje', { nombre, min: liga.nivel_min, max: liga.nivel_max }) +
      (cuota > 0 ? `\n\n${t('liga.cuotaEquipo', { monto: formatMoneda(cuota, liga.moneda) })}` : '') +
      (cuota > 0 && liga.instrucciones_pago ? `\n\n${liga.instrucciones_pago}` : '');
    Alert.alert(t('liga.invitacionEquipoTitulo', { nombre }), mensaje, [
      { text: t('liga.cancelar'), style: 'cancel' },
      {
        text: t('liga.enviarInvitacion'),
        onPress: async () => {
          try {
            setInscribiendo(true);
            const res = await ligaService.inscribirseDobles(idLiga, amigo.id_usuario);
            Alert.alert(t('liga.invitacionEnviada'), res?.mensaje ?? '');
            await cargar();
          } catch (e) {
            Alert.alert(t('liga.noSePudoInscribir'), e.message ?? t('liga.intentaNuevo'));
          } finally {
            setInscribiendo(false);
          }
        },
      },
    ]);
  }

  // NUEVO: dobles — el compañero acepta o rechaza el equipo
  async function responderEquipo(aceptar) {
    try {
      setInscribiendo(true);
      const res = await ligaService.responderEquipo(liga.mi_id_inscripcion, aceptar);
      Alert.alert(aceptar ? t('liga.listo') : t('liga.invitacionRechazada'), res?.mensaje ?? '');
      await cargar();
    } catch (e) {
      Alert.alert(t('comun.error'), e.message ?? t('liga.noSePudoResponder'));
    } finally {
      setInscribiendo(false);
    }
  }

  function confirmarInscripcion() {
    if (Number(liga.es_dobles ?? 0) === 1) { setShowSelector(true); return; }
    const cuota = Number(liga.cuota_inscripcion ?? 0);
    const mensaje = cuota > 0
      ? t('liga.cuotaSingles', { monto: formatMoneda(cuota, liga.moneda) }) +
        (liga.instrucciones_pago ? `\n\n${liga.instrucciones_pago}` : '')
      : t('liga.gratisInmediata');

    Alert.alert(t('liga.inscribirmeEn', { nombre: liga.nombre_oficial }), mensaje, [
      { text: t('liga.cancelar'), style: 'cancel' },
      {
        text: t('liga.inscribirme'),
        onPress: async () => {
          try {
            setInscribiendo(true);
            const res = await ligaService.inscribirse(idLiga);
            Alert.alert(
              res?.estadoInscripcion === 'INSC_ACTIVA' ? t('liga.listo') : t('liga.inscripcionRegistrada'),
              res?.mensaje ?? t('liga.inscripcionRegistradaPunto')
            );
            await cargar();
          } catch (e) {
            Alert.alert(t('liga.noSePudoInscribir'), e.message ?? t('liga.intentaNuevo'));
          } finally {
            setInscribiendo(false);
          }
        },
      },
    ]);
  }

  if (loading || !liga) {
    return (
      <SafeAreaView style={[styles.safe, { alignItems: 'center', justifyContent: 'center' }]}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.accent} />
        ) : (
          <Text style={styles.vacioText}>{t('liga.noSePudoCargar')}</Text>
        )}
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.safe}>
      {/* Cabecera: nombre oficial + auspiciador (siempre visible) */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerNivel}>
            <Text style={styles.headerNivelText}>{t('ranking.nivelRango', { min: liga.nivel_min, max: liga.nivel_max })}</Text>
          </View>
        </View>
        <Text style={styles.headerTitulo} numberOfLines={2}>{liga.nombre_oficial}</Text>
        <Text style={styles.headerSub}>
          {Number(liga.es_dobles ?? 0) === 1 ? t('liga.dobles') : t('liga.singles')} · {Number(liga.num_sets) === 3 ? t('detalle.formato3') : t('detalle.formato5')} · {formatRangoFechas(liga.fecha_inicio, liga.fecha_fin)}
        </Text>
        {liga.auspiciador_nombre ? (
          <TouchableOpacity
            style={styles.headerSponsor}
            disabled={!liga.auspiciador_sitio_web}
            onPress={() => Linking.openURL(liga.auspiciador_sitio_web).catch(() => {})}
            activeOpacity={0.8}
          >
            <SponsorLogo nombre={liga.auspiciador_nombre} logoUrl={liga.auspiciador_logo_url} size={30} width={56} dark />
            <Text style={styles.headerSponsorText} numberOfLines={1}>{t('ranking.presentadoPorNombre', { nombre: liga.auspiciador_nombre })}</Text>
            {liga.auspiciador_sitio_web ? <Ionicons name="open-outline" size={14} color="rgba(255,255,255,0.7)" /> : null}
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView
        style={styles.sheet}
        contentContainerStyle={styles.sheetContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => { setRefrescando(true); cargar(); }} />}
      >
        <PanelInscripcion
          liga={liga}
          inscribiendo={inscribiendo}
          onInscribirse={confirmarInscripcion}
          onResponderEquipo={responderEquipo}
        />

        <View style={styles.tabBar}>
          {TABS.map(tb => (
            <TouchableOpacity key={tb} style={styles.tabItem} onPress={() => setTab(tb)}>
              <Text style={[styles.tabText, tab === tb && styles.tabTextActive]}>
                {t(`liga.tabs.${tb}`)}{tb === 'Tabla' ? ` (${tabla.length})` : ''}
              </Text>
              {tab === tb && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'Tabla'    && <TabTabla tabla={tabla} liga={liga} navigation={navigation} />}
        {tab === 'Partidos' && <TabPartidos partidos={partidos} />}
        {tab === 'Reglas'   && <TabReglas liga={liga} />}

        <View style={{ height: 40 + insets.bottom }} />
      </ScrollView>

      {/* NUEVO: elegir compañero para inscribir el equipo */}
      <SelectorAmigoModal
        visible={showSelector}
        titulo={t('liga.conQuienEquipo')}
        onClose={() => setShowSelector(false)}
        onSelect={inscribirEquipo}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.dark },

  header: { paddingHorizontal: 24, paddingBottom: 30 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  headerNivel: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  headerNivelText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  headerTitulo: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', lineHeight: 26 },
  headerSub: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  headerSponsor: {
    flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', maxWidth: '100%',
    backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 5, marginTop: 12,
  },
  headerSponsorText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF', flexShrink: 1 },

  sheet: {
    flex: 1, backgroundColor: colors.background,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -14,
  },
  sheetContent: { paddingHorizontal: 24, paddingTop: 22 },

  // Panel inscripción
  panel: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 18,
  },
  panelActivo: { backgroundColor: colors.accentLight, alignItems: 'center' },
  panelPos: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  panelPosNum: { fontSize: 20, fontWeight: '900', color: colors.primary },
  panelTitulo: { fontSize: 15, fontWeight: '800', color: colors.textPrimary, marginBottom: 3 },
  panelTexto: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  panelInstrucciones: {
    fontSize: 13, color: colors.textPrimary, lineHeight: 19, marginTop: 10,
    backgroundColor: colors.background, borderRadius: 10, padding: 10,
  },
  inscribirBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: colors.accent, borderRadius: 30, paddingVertical: 14, marginBottom: 18, minHeight: 50,
  },
  inscribirText: { fontSize: 15, fontWeight: '800', color: colors.primary },

  // Tabs
  tabBar: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 12 },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  tabText: { fontSize: 14, fontWeight: '500', color: colors.textSecondary },
  tabTextActive: { color: colors.textPrimary, fontWeight: '700' },
  tabIndicator: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, backgroundColor: colors.accent, borderRadius: 2 },

  // Podio final
  podio: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 16 },
  podioTitulo: { fontSize: 15, fontWeight: '800', color: colors.textPrimary, textAlign: 'center', marginBottom: 12 },
  podioFila: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 10 },
  podioCol: { flex: 1, alignItems: 'center', maxWidth: 110 },
  podioAvatar: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, backgroundColor: '#ccc' },
  podioNombre: { fontSize: 12, fontWeight: '700', color: colors.textPrimary, textAlign: 'center', marginTop: 6, minHeight: 30 },
  podioPts: { fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
  podioBloque: { width: '100%', borderTopLeftRadius: 10, borderTopRightRadius: 10, alignItems: 'center', justifyContent: 'center' },
  podioPos: { fontSize: 26, fontWeight: '900', color: '#FFFFFF' },

  // Tabla
  tablaHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6 },
  thText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  thNum: { textAlign: 'center' },
  fila: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, paddingHorizontal: 8, borderRadius: 14, marginBottom: 6,
    backgroundColor: colors.surface,
  },
  filaYo: { backgroundColor: colors.accentLight },
  filaPos: { width: COL.pos, fontSize: 14, fontWeight: '700', color: colors.textSecondary },
  filaPosTop: { color: colors.textPrimary, fontWeight: '900' },
  filaJugador: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 4 },
  filaAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#ccc' },
  // NUEVO: dobles
  filaPareja: { width: 38, height: 32 },
  filaParejaAvatar: {
    position: 'absolute', width: 24, height: 24, borderRadius: 12,
    backgroundColor: '#ccc', borderWidth: 1.5, borderColor: colors.background,
  },
  panelAcciones: { flexDirection: 'row', gap: 10, marginTop: 12 },
  panelAceptar: {
    flex: 1, backgroundColor: colors.accent, borderRadius: 22,
    paddingVertical: 11, alignItems: 'center', justifyContent: 'center', minHeight: 44,
  },
  panelAceptarText: { fontSize: 14, fontWeight: '800', color: colors.primary },
  panelRechazar: {
    flex: 1, borderWidth: 1.5, borderColor: colors.textPrimary, borderRadius: 22,
    paddingVertical: 11, alignItems: 'center', justifyContent: 'center',
  },
  panelRechazarText: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  filaNombre: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.textPrimary, lineHeight: 17 },
  filaNum: { width: COL.num, textAlign: 'center', fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  filaPts: { width: COL.pts, textAlign: 'center', fontSize: 16, fontWeight: '900', color: colors.textPrimary },
  filaAccion: { width: COL.accion, alignItems: 'flex-end' },
  retarBtn: {
    borderWidth: 1.5, borderColor: colors.textPrimary, borderRadius: 16,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  retarText: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
  tuText: { fontSize: 13, fontWeight: '800', color: colors.textPrimary, paddingRight: 8 },
  bloqueado: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: COL.accion },
  bloqueadoText: { fontSize: 10, color: colors.textSecondary, fontWeight: '600', flexShrink: 1, lineHeight: 12 },
  leyenda: { fontSize: 11, color: colors.textSecondary, marginTop: 8, textAlign: 'center' },

  // Partidos
  partidoCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, marginBottom: 10, gap: 8 },
  partidoHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  partidoFecha: { flex: 1, fontSize: 12, color: colors.textSecondary },
  estadoChip: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  estadoFin: { backgroundColor: colors.border },
  estadoProg: { backgroundColor: colors.accentLight },
  estadoChipText: { fontSize: 11, fontWeight: '700', color: colors.textPrimary },
  pjRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pjAvatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#ccc' },
  pjNombre: { flex: 1, fontSize: 14, color: colors.textPrimary },
  pjGanador: { fontWeight: '800' },
  pjPuntos: { fontSize: 12, fontWeight: '800', minWidth: 26, textAlign: 'right' },
  pjPuntosMas: { color: colors.positive },
  pjPuntosMenos: { color: colors.error },
  pjSets: {
    width: 28, height: 28, borderRadius: 6, backgroundColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  pjSetsGanador: { backgroundColor: colors.accent },
  pjSetsText: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },

  // Reglas
  reglaTitulo: { fontSize: 15, fontWeight: '800', color: colors.textPrimary, marginTop: 8, marginBottom: 10 },
  puntajeTabla: { backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden', marginBottom: 16 },
  puntajeFila: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 14 },
  puntajeHeader: { backgroundColor: colors.dark },
  puntajeTh: { flex: 1, fontSize: 12, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  puntajeCelda: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.textPrimary, textAlign: 'center' },
  reglaItem: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  reglaDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent, marginTop: 7 },
  reglaTexto: { flex: 1, fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  datosCard: { backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 14 },
  datoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  datoBorde: { borderBottomWidth: 1, borderBottomColor: colors.border },
  datoLabel: { flex: 1, fontSize: 14, color: colors.textSecondary },
  datoValor: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, maxWidth: '55%', textAlign: 'right' },

  vacio: { alignItems: 'center', marginTop: 36, gap: 10 },
  vacioText: { fontSize: 14, color: colors.textSecondary, textAlign: 'center' },
});