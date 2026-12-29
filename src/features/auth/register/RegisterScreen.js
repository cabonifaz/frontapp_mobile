import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, Linking,
  ImageBackground, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';   // CORREGIDO: barra de estado y botones de Android
import { Ionicons } from '@expo/vector-icons';
import { elegirUnaImagen } from '../../../utils/elegirImagen';   // NUEVO (07): cámara o galería
import { useTranslation } from 'react-i18next';
import { colors } from '../../../constants';
import { URL_PRIVACIDAD } from '../../../constants/legal';
import { PrimaryButton } from '../../../components/common';
import { CircularCropModal } from '../../../components/CircularCropModal';
import { authService } from '../../../services/authService';
import { usuarioService } from '../../../services/usuarioService';
import { DEPORTES, GENEROS, DEPORTE_DEFAULT } from '../../../constants/maestro';
import { guardarDeporteActivo } from '../../../utils/deporteActivo';   // NUEVO (07)
import { uploadImage } from '../../../services/imagenService';
import { SelectorClub } from '../../../components/SelectorClub';

// NUEVO: edad mínima para usar la app (la base de datos también lo valida: CFG_EDAD_MINIMA)
const EDAD_MIN = 18;
const EDAD_MAX = 90;

const NIVEL_JUEGO_MAP = {
  'Principiante': 1,
  'Intermedio':   2,
  'Avanzado':     3,
  'Elite':        4,
};

// APP-AVO-063: el género es obligatorio y solo hay dos opciones (Hombre / Mujer).
const GENERO_OPCIONES = ['Masculino', 'Femenino'];
const GENERO_MAP = {
  'Masculino': GENEROS.MASCULINO,
  'Femenino':  GENEROS.FEMENINO,
};

// APP-AVO-062: la fecha de nacimiento reemplaza a la edad (la edad se calcula desde la fecha).
const DIAS = Array.from({ length: 31 }, (_, i) => String(i + 1));
const ANIO_ACTUAL = new Date().getFullYear();
const ANIOS = Array.from({ length: EDAD_MAX - EDAD_MIN + 1 }, (_, i) => String(ANIO_ACTUAL - EDAD_MIN - i));

// día / mes (nombre) / año -> { fecha: 'AAAA-MM-DD', edad }, o null si esa fecha no existe
function armarFecha(dia, mes, anio, meses) {
  const m = (Array.isArray(meses) ? meses.indexOf(mes) : -1) + 1;
  if (!dia || !anio || m < 1) return null;
  const d = Number(dia);
  const y = Number(anio);
  const f = new Date(y, m - 1, d);
  if (f.getFullYear() !== y || f.getMonth() !== m - 1 || f.getDate() !== d) return null;   // ej. 31 de febrero
  const hoy = new Date();
  let edad = hoy.getFullYear() - y;
  if (hoy.getMonth() < m - 1 || (hoy.getMonth() === m - 1 && hoy.getDate() < d)) edad -= 1;
  return { fecha: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, edad };
}

const DEPORTE_MAP     = { 'fronton': DEPORTES.FRONTON, 'tenis': DEPORTES.TENIS, 'padel': DEPORTES.PADEL };
const PARTIDOS_MAP    = { '0': 0, '1': 1, '2 o más': 2 };
const NIVEL_FISICO_MAP = { 'Bajo': 1, 'Normal': 2, 'Bueno': 3 };

// NUEVO (idiomas): las opciones guardan SIEMPRE el mismo valor interno (el de arriba,
// que usan los mapas para enviar ids al backend). Solo se traduce el texto visible.
const CLAVE_OPCION = {
  'Masculino':           'registro.opciones.masculino',
  'Femenino':            'registro.opciones.femenino',
  'Principiante':        'registro.opciones.principiante',
  'Intermedio':          'registro.opciones.intermedio',
  'Avanzado':            'registro.opciones.avanzado',
  'Elite':               'registro.opciones.elite',
  '2 o más':             'registro.opciones.dosOMas',
  'Bajo':                'registro.opciones.bajo',
  'Normal':              'registro.opciones.normal',
  'Bueno':               'registro.opciones.bueno',
  // NUEVO (036): mano dominante
  'Diestro':             'mano.MANO_DIESTRO',
  'Zurdo':               'mano.MANO_ZURDO',
  'Ambidiestro':         'mano.MANO_AMBIDIESTRO',
};

// NUEVO (036): opción visible -> código que guarda el backend
const MANO_MAP = { 'Diestro': 'MANO_DIESTRO', 'Zurdo': 'MANO_ZURDO', 'Ambidiestro': 'MANO_AMBIDIESTRO' };
function useEtiquetaOpcion() {
  const { t } = useTranslation();
  return (opt) => (CLAVE_OPCION[opt] ? t(CLAVE_OPCION[opt]) : opt);
}

// --- Shared sub-components ---

function Stepper({ step }) {
  return (
    <View style={styles.stepper}>
      {[1, 2, 3, 4].map((s) => (
        <View key={s} style={[styles.stepBar, step >= s && styles.stepBarActive]} />
      ))}
    </View>
  );
}

function UnderlineField({ label, value, onChangeText, placeholder, keyboardType = 'default', secureTextEntry, autoCapitalize = 'sentences' }) {
  // NUEVO: en la contraseña, el ojito muestra u oculta lo escrito
  const [ver, setVer] = useState(false);
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={secureTextEntry ? styles.fieldFilaClave : null}>
        <TextInput
          style={[styles.fieldInput, secureTextEntry && { flex: 1, borderBottomWidth: 0 }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry && !ver}
          autoCapitalize={autoCapitalize}
          autoCorrect={secureTextEntry ? false : undefined}
        />
        {secureTextEntry && (
          <TouchableOpacity onPress={() => setVer(v => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={{ padding: 4 }}>
            <Ionicons name={ver ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// Desplegable pequeño y desplazable. Se abre DENTRO del formulario (no flotando
// encima): en Android, lo que sobresale del contenedor no recibe el desplazamiento.
const ALTO_OPCION = 44;
const OPCIONES_VISIBLES = 4;

function DropdownField({ label, value, options, onSelect }) {
  const [open, setOpen] = useState(false);
  const listaRef = React.useRef(null);
  const etiqueta = useEtiquetaOpcion();   // NUEVO: texto visible según el idioma

  // Al abrir, lleva la lista a la opción ya elegida
  function alAbrir() {
    const nuevo = !open;
    setOpen(nuevo);
    if (nuevo && value) {
      const idx = options.indexOf(value);
      if (idx > 0) {
        setTimeout(() => listaRef.current?.scrollTo({ y: idx * ALTO_OPCION, animated: false }), 0);
      }
    }
  }

  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity
        style={styles.dropdownTrigger}
        onPress={alAbrir}
        activeOpacity={0.7}
      >
        <Text style={[styles.dropdownValue, !value && { color: colors.textSecondary }]} numberOfLines={1}>
          {value ? etiqueta(value) : label}
        </Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      {open && (
        <View style={styles.dropdownList}>
          <ScrollView
            ref={listaRef}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            style={{ maxHeight: ALTO_OPCION * OPCIONES_VISIBLES }}
          >
            {options.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={styles.dropdownItem}
                onPress={() => { onSelect(opt); setOpen(false); }}
                activeOpacity={0.7}
              >
                <Text style={[styles.dropdownItemText, value === opt && { color: colors.accent, fontWeight: '600' }]}>
                  {etiqueta(opt)}
                </Text>
                {value === opt && <Ionicons name="checkmark" size={16} color={colors.accent} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

function RadioGroup({ question, options, selected, onSelect }) {
  const etiqueta = useEtiquetaOpcion();   // NUEVO: texto visible según el idioma
  return (
    <View style={styles.radioGroup}>
      <Text style={styles.radioQuestion}>{question}</Text>
      {options.map((opt) => (
        <TouchableOpacity
          key={opt}
          style={[styles.radioRow, selected === opt && styles.radioRowSelected]}
          onPress={() => onSelect(opt)}
          activeOpacity={0.7}
        >
          <View style={[styles.radioOuter, selected === opt && styles.radioOuterSelected]}>
            {selected === opt && <View style={styles.radioInner} />}
          </View>
          <Text style={styles.radioLabel}>{etiqueta(opt)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function CheckboxRow({ label, checked, onToggle }) {
  return (
    <TouchableOpacity style={styles.checkRow} onPress={onToggle} activeOpacity={0.7}>
      <View style={[styles.checkBox, checked && styles.checkBoxActive]}>
        {checked && <Text style={styles.checkMark}>✓</Text>}
      </View>
      <Text style={styles.checkLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

// --- Step 1: Información básica ---
function Step1({ data, setData, onNext, loading, completar }) {
  const { t } = useTranslation();
  const MESES = t('fechas.meses', { returnObjects: true });
  // NUEVO: al completar el registro de una cuenta de Google / Facebook no se piden correo ni contraseña
  const canContinue = data.terminos && data.nombre && data.apellido && data.genero
    && data.dia && data.mes && data.anio
    && (completar || (data.correo && data.contrasena));

  return (
    <ScrollView
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.stepTitle}>{completar ? t('registro.completarTitulo') : t('registro.infoBasica')}</Text>
      {completar && <Text style={styles.stepSubtitle}>{t('registro.completarTexto')}</Text>}

      <UnderlineField
        label={t('registro.nombre')}
        value={data.nombre}
        onChangeText={(v) => setData({ ...data, nombre: v })}
        placeholder="Juan Pablo"
      />
      <UnderlineField
        label={t('registro.apellido')}
        value={data.apellido}
        onChangeText={(v) => setData({ ...data, apellido: v })}
        placeholder="Varillas"
      />

      <DropdownField
        label={t('registro.genero')}
        value={data.genero}
        options={GENERO_OPCIONES}
        onSelect={(v) => setData({ ...data, genero: v })}
      />

      <Text style={styles.fieldLabel}>{t('editarPerfil.fechaNacimiento')}</Text>
      <View style={styles.halfRow}>
        <View style={{ flex: 1, marginRight: 6 }}>
          <DropdownField label={t('editarPerfil.dia')} value={data.dia} options={DIAS}
            onSelect={(v) => setData({ ...data, dia: v })} />
        </View>
        <View style={{ flex: 2, marginHorizontal: 6 }}>
          <DropdownField label={t('editarPerfil.mes')} value={data.mes} options={Array.isArray(MESES) ? MESES : []}
            onSelect={(v) => setData({ ...data, mes: v })} />
        </View>
        <View style={{ flex: 1.4, marginLeft: 6 }}>
          <DropdownField label={t('editarPerfil.anio')} value={data.anio} options={ANIOS}
            onSelect={(v) => setData({ ...data, anio: v })} />
        </View>
      </View>
      <Text style={styles.edadHint}>{t('registro.edadHint', { edad: EDAD_MIN })}</Text>

      <SelectorClub value={data.club} onChange={(c) => setData({ ...data, club: c })} />

      {completar ? (
        data.correo ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{t('registro.correo')}</Text>
            <Text style={[styles.fieldInput, { color: colors.textSecondary }]}>{data.correo}</Text>
          </View>
        ) : null
      ) : (
        <UnderlineField
          label={t('registro.correo')}
          value={data.correo}
          onChangeText={(v) => setData({ ...data, correo: v })}
          placeholder="jvarillas@icloud.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
      )}

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>{t('registro.celular')}</Text>
        <View style={[styles.halfRow, { gap: 8 }]}>
          <View style={{ width: 80 }}>
            <View style={styles.dropdownTrigger}>
              <Text style={styles.dropdownValue}>PE</Text>
              <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <TextInput
              style={styles.fieldInput}
              value={data.celular}
              onChangeText={(v) => setData({ ...data, celular: v })}
              placeholder="967753444"
              placeholderTextColor={colors.textSecondary}
              keyboardType="phone-pad"
              autoComplete="off"
              importantForAutofill="no"
              maxLength={15}
            />
          </View>
        </View>
      </View>

      {!completar && (
        <UnderlineField
          label={t('registro.contrasena')}
          value={data.contrasena}
          onChangeText={(v) => setData({ ...data, contrasena: v })}
          placeholder={t('registro.contrasenaPlaceholder')}
          secureTextEntry
          autoCapitalize="none"
        />
      )}

      <CheckboxRow
        label={t('registro.terminos')}
        checked={data.terminos}
        onToggle={() => setData({ ...data, terminos: !data.terminos })}
      />
      <TouchableOpacity onPress={() => Linking.openURL(URL_PRIVACIDAD)} activeOpacity={0.7} style={{ marginTop: 8 }}>
        <Text style={{ fontSize: 13, color: colors.textSecondary, textDecorationLine: 'underline' }}>
          {t('registro.verPrivacidad')}
        </Text>
      </TouchableOpacity>

      <View style={{ marginTop: 28 }}>
        <PrimaryButton title={t('registro.siguiente')} onPress={onNext} disabled={!canContinue || loading} loading={loading} />
      </View>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

// --- Step 2: Selecciona un deporte ---

// APP-AVO-075: se pueden elegir hasta 3 deportes. Los que aún no están habilitados se pueden
// marcar como "próximamente", pero al menos uno tiene que estar disponible (ahí se crea el perfil).
const MAX_DEPORTES = 3;
const DEPORTES_PROXIMAMENTE = ['tenis', 'padel'];

function Step2({ data, setData, onNext, onBack }) {
  const { t } = useTranslation();

  function alternarDeporte(id) {
    const actuales = data.deportes ?? [];
    let nuevos;
    if (actuales.includes(id)) nuevos = actuales.filter(x => x !== id);
    else if (actuales.length >= MAX_DEPORTES) return;
    else nuevos = [...actuales, id];
    // el deporte "principal" (el del cuestionario de nivel) es el primero disponible
    const principal = nuevos.find(x => !DEPORTES_PROXIMAMENTE.includes(x)) ?? '';
    setData({ ...data, deportes: nuevos, deporte: principal });
  }
  const seleccionados = data.deportes ?? [];
  const deportes = [
    {
      id: 'fronton',
      label: t('deportes.fronton'),
      uri: 'https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?w=400&q=80',
    },
    {
      id: 'tenis',
      label: t('deportes.tenis'),
      uri: 'https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?w=400&q=80',
      proximamente: true,
    },
    {
      id: 'padel',
      label: t('deportes.padel'),
      uri: 'https://images.unsplash.com/photo-1646649853703-7645147474ba?w=400&q=80',
      proximamente: true,
    },
  ];

  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.stepTitle}>{t('registro.deporteTitulo')}</Text>
      <Text style={styles.stepSubtitle}>{t('registro.deporteSubtitulo')}</Text>

      <View style={styles.sportGrid}>
        {deportes.map((d) => (
          <TouchableOpacity
            key={d.id}
            style={[styles.sportCard, seleccionados.includes(d.id) && styles.sportCardSelected, d.proximamente && { opacity: 0.8 }]}
            onPress={() => alternarDeporte(d.id)}
            activeOpacity={0.8}
          >
            <ImageBackground
              source={{ uri: d.uri }}
              style={styles.sportCardImage}
              imageStyle={{ borderRadius: 13 }}
            >
              <View style={styles.sportOverlay} />
              {d.proximamente && (
                <View style={styles.proximamenteBadge}>
                  <Text style={styles.proximamenteText}>{t('registro.proximamente')}</Text>
                </View>
              )}
              {seleccionados.includes(d.id) && (
                <View style={styles.sportCheck}>
                  <Text style={{ color: colors.white, fontWeight: 'bold' }}>✓</Text>
                </View>
              )}
              <Text style={styles.sportLabel}>{d.label}</Text>
            </ImageBackground>
          </TouchableOpacity>
        ))}
      </View>

      {seleccionados.length > 0 && !data.deporte && (
        <Text style={styles.edadHint}>{t('registro.deporteDisponible')}</Text>
      )}

      <View style={styles.navRow}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <PrimaryButton title={t('registro.atras')} onPress={onBack} variant="outline" />
        </View>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <PrimaryButton title={t('registro.siguiente')} onPress={onNext} disabled={!data.deporte} />
        </View>
      </View>
    </View>
  );
}

// --- Step 3: Determina tu nivel ---

function Step3({ data, setData, onNext, onBack }) {
  const { t } = useTranslation();
  const canContinue = data.nivel && data.partidos_semana && data.lecciones && data.nivel_fisico && data.mano;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.stepTitle}>{t('registro.nivelTitulo')}</Text>
      <Text style={styles.stepSubtitle}>{t('registro.nivelSubtitulo')}</Text>

      <RadioGroup
        question={t('registro.preguntaNivel')}
        options={['Principiante', 'Intermedio', 'Avanzado', 'Elite']}
        selected={data.nivel}
        onSelect={(v) => setData({ ...data, nivel: v })}
      />
      <RadioGroup
        question={t('registro.preguntaPartidos')}
        options={['0', '1', '2 o más']}
        selected={data.partidos_semana}
        onSelect={(v) => setData({ ...data, partidos_semana: v })}
      />
      <RadioGroup
        question={t('registro.preguntaLecciones')}
        options={['0', '1', '2 o más']}
        selected={data.lecciones}
        onSelect={(v) => setData({ ...data, lecciones: v })}
      />
      <RadioGroup
        question={t('registro.preguntaFisico')}
        options={['Bajo', 'Normal', 'Bueno']}
        selected={data.nivel_fisico}
        onSelect={(v) => setData({ ...data, nivel_fisico: v })}
      />
      {/* NUEVO (036): mano dominante */}
      <RadioGroup
        question={t('registro.preguntaMano')}
        options={['Diestro', 'Zurdo', 'Ambidiestro']}
        selected={data.mano}
        onSelect={(v) => setData({ ...data, mano: v })}
      />

      <CheckboxRow
        label={t('registro.serProfesor')}
        checked={data.es_profesor}
        onToggle={() => setData({ ...data, es_profesor: !data.es_profesor })}
      />

      {data.es_profesor && (
        <View style={[styles.fieldGroup, { marginTop: 12 }]}>
          <Text style={[styles.fieldLabel, { fontWeight: '700' }]}>{t('registro.logros')}</Text>
          <TextInput
            style={styles.logrosInput}
            value={data.logros}
            onChangeText={(v) => setData({ ...data, logros: v })}
            placeholder={t('registro.logrosPlaceholder')}
            placeholderTextColor={colors.textSecondary}
            multiline
            textAlignVertical="top"
          />
        </View>
      )}

      <View style={[styles.navRow, { marginTop: 24 }]}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <PrimaryButton title={t('registro.atras')} onPress={onBack} variant="outline" />
        </View>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <PrimaryButton title={t('registro.siguiente')} onPress={onNext} disabled={!canContinue} />
        </View>
      </View>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

// --- Step 4: Foto de perfil ---

function Step4({ onFinish, onBack, loading, fotoUri, setFotoUri, fotoCropParams, setFotoCropParams }) {
  const { t } = useTranslation();
  const [rawUri, setRawUri] = useState(null);

  async function pickImage() {
    // NUEVO (07): tomar la foto con la cámara o elegirla de la galería
    const uri = await elegirUnaImagen(t('imagen.tituloPerfil'));
    if (uri) setRawUri(uri);
  }

  return (
    <View style={{ flex: 1 }}>
      <CircularCropModal
        visible={!!rawUri}
        imageUri={rawUri}
        onCancel={() => setRawUri(null)}
        onCrop={(uri, params) => { setFotoUri(uri); setFotoCropParams(params); setRawUri(null); }}
      />
      <Text style={styles.stepTitle}>{t('registro.fotoTitulo')}</Text>
      <Text style={styles.stepSubtitle}>{t('registro.fotoSubtitulo')}</Text>
      <Text style={[styles.stepSubtitle, { color: colors.accent, marginBottom: 0 }]}>{t('registro.opcional')}</Text>

      <View style={styles.avatarWrapper}>
        <TouchableOpacity style={styles.avatarCircle} onPress={pickImage} activeOpacity={0.8}>
          {fotoUri ? (
            (() => {
              const PREVIEW = 160;
              const cp = fotoCropParams;
              if (cp?.naturalW) {
                const s = PREVIEW / cp.w;
                return (
                  <Image
                    source={{ uri: fotoUri }}
                    style={{
                      position: 'absolute',
                      width: cp.naturalW * s,
                      height: cp.naturalH * s,
                      left: -cp.x * s,
                      top: -cp.y * s,
                    }}
                  />
                );
              }
              return <Image source={{ uri: fotoUri }} style={styles.avatarImage} />;
            })()
          ) : (
            <Ionicons name="person-outline" size={64} color={colors.textSecondary} />
          )}
          <View style={styles.avatarPlusBadge}>
            <Ionicons name={fotoUri ? 'pencil' : 'add'} size={18} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
        <Text style={styles.avatarHint}>{fotoUri ? t('registro.tocaCambiar') : t('registro.tocaSubir')}</Text>
      </View>

      <View style={styles.navRow}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <PrimaryButton title={t('registro.atras')} onPress={onBack} variant="outline" />
        </View>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <PrimaryButton title={t('registro.confirmar')} onPress={onFinish} loading={loading} />
        </View>
      </View>
    </View>
  );
}

// --- Step 5: Nivel revelado ---

function StepNivel({ nivel, puntaje, onStart }) {
  const { t } = useTranslation();
  return (
    <View style={styles.nivelScreen}>
      <View style={styles.nivelCircle}>
        <View style={styles.nivelStarWrapper}>
          <Text style={styles.nivelStarEmoji}>⭐</Text>
          <Text style={styles.nivelNumber}>{nivel}</Text>
        </View>
      </View>

      <Text style={styles.nivelTitle}>{t('registro.nivelRevelado', { nivel })}</Text>
      <Text style={styles.nivelSubtitle}>
        {puntaje != null
          ? t('registro.puntosOtorgados', { puntos: Number(puntaje).toFixed(1) })
          : t('registro.primerosPuntos')
        }{'\n'}{t('registro.juegaMas')}
      </Text>

      <TouchableOpacity style={styles.nivelBtn} onPress={onStart} activeOpacity={0.85}>
        <Text style={styles.nivelBtnText}>{t('registro.empezar')}</Text>
      </TouchableOpacity>
    </View>
  );
}

// --- Main Screen ---

const STEP_TITLES = ['registro.pasos.registro', 'registro.pasos.deporte', 'registro.pasos.nivel', 'registro.pasos.foto'];

export function RegisterScreen({ navigation, route }) {
  const { t } = useTranslation();   // NUEVO: idiomas
  const MESES = t('fechas.meses', { returnObjects: true });   // nombres de los meses de la fecha de nacimiento
  const insets = useSafeAreaInsets();
  // NUEVO: cuenta creada con Google / Facebook que aún no hizo el cuestionario.
  // Ya tiene sesión: se piden sus datos, deporte, nivel, mano y foto, sin correo ni contraseña.
  const completar = !!route?.params?.completar;
  const [misDatos, setMisDatos] = useState(null);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [nivelObtenido, setNivelObtenido] = useState(null);
  const [puntajeObtenido, setPuntajeObtenido] = useState(null);
  const [fotoUri,       setFotoUri]       = useState(null);
  const [fotoCropParams, setFotoCropParams] = useState(null);
  const [data, setData] = useState({
    nombre: '', apellido: '', genero: '', dia: '', mes: '', anio: '',
    correo: '', celular: '', contrasena: '',
    terminos: false,
    deporte: '', deportes: [], club: null,
    nivel: '', partidos_semana: '', lecciones: '', nivel_fisico: '', mano: '',
    es_profesor: false, logros: '',
  });

  // NUEVO: al completar, se precargan nombre, apellidos, correo y celular de la cuenta
  useEffect(() => {
    if (!completar) return;
    usuarioService.misDatos()
      .then(d => {
        if (!d) return;
        setMisDatos(d);
        // Si la cuenta ya tiene fecha de nacimiento ('AAAA-MM-DD'), se precarga
        const [fy, fm, fd] = String(d.fecha_nacimiento ?? '').slice(0, 10).split('-');
        setData(prev => ({
          ...prev,
          nombre:   prev.nombre   || d.nombre    || '',
          apellido: prev.apellido || d.apellidos || '',
          correo:   d.correo || prev.correo,
          celular:  prev.celular  || d.telefono  || '',
          dia:      prev.dia  || (fd ? String(Number(fd)) : ''),
          mes:      prev.mes  || (fm && Array.isArray(MESES) ? (MESES[Number(fm) - 1] ?? '') : ''),
          anio:     prev.anio || (fy ?? ''),
        }));
      })
      .catch(() => {});
  }, [completar]);

  async function salirDelRegistro() {
    // Sin el cuestionario no se puede entrar: vuelve al inicio de sesión
    await authService.logout();
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  }

  async function handleNextStep1() {
    if (!data.nombre || !data.apellido || (!completar && (!data.correo || !data.contrasena))) {
      Alert.alert(t('registro.errores.camposRequeridos'), t('registro.errores.completaCampos'));
      return;
    }
    // APP-AVO-062 / 063: género y fecha de nacimiento obligatorios; mínimo 18 años
    if (!data.genero) {
      Alert.alert(t('registro.genero'), t('registro.errores.generoMensaje'));
      return;
    }
    const nac = armarFecha(data.dia, data.mes, data.anio, MESES);
    if (!nac) {
      Alert.alert(t('editarPerfil.fechaNacimiento'), t('editarPerfil.errorFechaInvalida'));
      return;
    }
    if (nac.edad < EDAD_MIN || nac.edad > EDAD_MAX) {
      Alert.alert(t('editarPerfil.fechaNacimiento'), t('registro.edadHint', { edad: EDAD_MIN }));
      return;
    }
    if (!data.terminos) {
      Alert.alert(t('registro.errores.terminosTitulo'), t('registro.errores.terminosMensaje'));
      return;
    }

    if (completar) { setStep(2); return; }   // NUEVO: la cuenta ya existe, no se valida el correo

    // Limpiamos espacios y pasamos a minúsculas para evitar duplicados "invisibles"
    const correoLimpio = data.correo.trim().toLowerCase();

    try {
      setLoading(true);
      const disponible = await authService.verificarCorreo(correoLimpio);
      if (!disponible) {
        Alert.alert(t('registro.errores.correoEnUso'), t('registro.errores.correoEnUsoMensaje'));
        return;
      }

      setData({ ...data, correo: correoLimpio });
      setStep(2);
    } catch (e) {
      // Si hay error de red, NO debe avanzar
      Alert.alert(t('registro.errores.conexion'), t('registro.errores.conexionMensaje'));
    } finally {
      setLoading(false);
    }
  }

  async function handleFinish() {
    try {
      setLoading(true);
      const idGenero = GENERO_MAP[data.genero];
      const nac = armarFecha(data.dia, data.mes, data.anio, MESES);   // { fecha, edad }
      if (!nac || !idGenero) {
        Alert.alert(t('registro.errores.camposRequeridos'), t('registro.errores.completaCampos'));
        return;
      }

      // NUEVO: cuenta de Google / Facebook → solo se actualizan sus datos (ya tiene sesión)
      if (completar) {
        try {
          await usuarioService.actualizarPerfil({
            nombre:          data.nombre.trim(),
            apellidos:       data.apellido.trim(),
            telefono:        data.celular,
            fechaNacimiento: nac.fecha,
            sobreMi:         misDatos?.sobre_mi ?? null,
          });
        } catch (e) {
          Alert.alert(t('comun.error'), e.message);
          return;
        }
      }

      if (!completar) {
        // 1. Crear cuenta
        try {
          await authService.registrar({
            ...data,
            apellidos: data.apellido,
            telefono:  data.celular || null,
            id_genero: idGenero,
          });
        } catch (e) {
          Alert.alert(t('registro.errores.registrarse'), e.message);
          return;
        }

        // 2. Login automático para obtener el token JWT
        try {
          await authService.login(data.correo, data.contrasena);
        } catch (e) {
          Alert.alert(t('registro.errores.iniciarSesion'), e.message);
          return;
        }

        // APP-AVO-062: guarda la fecha de nacimiento en el perfil (la cuenta ya existe,
        // por eso un fallo aquí no detiene el registro; se puede completar en Editar perfil)
        try {
          await usuarioService.actualizarPerfil({
            nombre:          data.nombre.trim(),
            apellidos:       data.apellido.trim(),
            telefono:        data.celular,
            fechaNacimiento: nac.fecha,
            sobreMi:         null,
          });
        } catch (e) {
          console.log('No se pudo guardar la fecha de nacimiento:', e?.message);
        }
      }

      // 3. Subir foto de perfil a Cloudinary si existe una seleccionada
      if (fotoUri) {
        try {
          const fotoUrl = await uploadImage(fotoUri, fotoCropParams);
          await usuarioService.actualizarFoto(fotoUrl);
        } catch (e) {
          console.log('No se pudo subir la foto de perfil:', e.message);
        }
      }

      // APP-AVO-075: guarda los deportes elegidos (si falla no detiene el registro: sin elección
      // se muestran todos los deportes al entrar)
      try {
        await usuarioService.guardarDeportes((data.deportes ?? []).map(d => DEPORTE_MAP[d]).filter(Boolean));
      } catch (e) {
        console.log('No se pudieron guardar los deportes elegidos:', e?.message);
      }

      // APP-AVO-065: club al que pertenece (opcional; si falla no detiene el registro)
      if (data.club?.id) {
        try { await usuarioService.actualizarClub(data.club.id); }
        catch (e) { console.log('No se pudo guardar el club:', e?.message); }
      }

      // 4. Enviar cuestionario
      let nivelCalculado = 1;
      try {
        const idDeporte = DEPORTE_MAP[data.deporte] ?? DEPORTE_DEFAULT;
        const resultado = await usuarioService.cuestionario({
          idDeporte,
          nivelFisico:        NIVEL_FISICO_MAP[data.nivel_fisico] ?? 1,
          nivelJuego:         NIVEL_JUEGO_MAP[data.nivel] ?? 1,
          partidosSemanales:  PARTIDOS_MAP[data.partidos_semana] ?? 0,
          leccionesSemanales: PARTIDOS_MAP[data.lecciones] ?? 0,
          edad:               nac.edad,
          idGenero,
        });
        nivelCalculado = resultado.nivelCalculado ?? 1;
        setPuntajeObtenido(resultado.puntajeInicial ?? null);
      } catch (e) {
        Alert.alert(t('registro.errores.cuestionario'), e.message ?? t('registro.errores.cuestionarioMensaje'));
        if (completar) return;   // NUEVO: sin cuestionario no se puede entrar; puede volver a intentarlo
      }

      // NUEVO (036): guardar mano dominante (si falla no detiene el registro)
      if (MANO_MAP[data.mano]) {
        try { await usuarioService.actualizarManoDominante(MANO_MAP[data.mano]); } catch (_) {}
      }

      // 5. Crear perfil de profesor si aplica
      if (data.es_profesor) {
        try {
          await usuarioService.crearPerfilProfesor({
            aniosExperiencia:   0,
            descripcion:        data.logros || '',
            tarifaReferencial:  0,
          });
        } catch (_) {}
      }

      setNivelObtenido(nivelCalculado);
      setStep(5);
    } finally {
      setLoading(false);
    }
  }

  // Pantalla de nivel revelado (sin header/stepper)
  if (step === 5) {
    return (
      <StepNivel
        nivel={nivelObtenido || 1}
        puntaje={puntajeObtenido}
        onStart={async () => {
          // NUEVO (07): entra directo al deporte con el que se registró
          await guardarDeporteActivo(DEPORTE_MAP[data.deporte] ?? DEPORTE_DEFAULT);
          navigation.replace('MainTabs');
        }}
      />
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 16, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (step === 1 ? (completar ? salirDelRegistro() : navigation.goBack()) : setStep(step - 1))}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t(STEP_TITLES[step - 1])}</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        <Stepper step={step} />

        <View style={{ flex: 1, marginTop: 24 }}>
          {step === 1 && (
            <Step1
              data={data}
              setData={setData}
              onNext={handleNextStep1}
              loading={loading}
              completar={completar}
            />
          )}
          {step === 2 && (
            <Step2
              data={data}
              setData={setData}
              onNext={() => setStep(3)}
              onBack={() => setStep(1)}
            />
          )}
          {step === 3 && (
            <Step3
              data={data}
              setData={setData}
              onNext={() => setStep(4)}
              onBack={() => setStep(2)}
            />
          )}
          {step === 4 && (
            <Step4
              onFinish={handleFinish}
              onBack={() => setStep(3)}
              loading={loading}
              fotoUri={fotoUri}
              setFotoUri={setFotoUri}
              fotoCropParams={fotoCropParams}
              setFotoCropParams={setFotoCropParams}
            />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 60,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },

  // Stepper
  stepper: {
    flexDirection: 'row',
    gap: 6,
  },
  stepBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  stepBarActive: {
    backgroundColor: colors.accent,
  },

  // Step typography
  stepTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  stepSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 8,
    lineHeight: 20,
  },

  // NUEVO
  edadHint: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: -8,
    marginBottom: 16,
  },

  // Underline input
  fieldGroup: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: 8,
  },
  fieldFilaClave: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: '#1C1C1C' },
  fieldInput: {
    fontSize: 15,
    color: colors.textPrimary,
    borderBottomWidth: 1,
    borderBottomColor: '#1C1C1C',
    paddingVertical: 10,
    paddingHorizontal: 2,
  },

  // Dropdown
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#1C1C1C',
    paddingVertical: 10,
    paddingHorizontal: 2,
  },
  dropdownValue: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
  },
  chevron: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  dropdownList: {
    marginTop: 6,
    backgroundColor: colors.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  dropdownItem: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  dropdownItemText: {
    fontSize: 15,
    color: colors.textPrimary,
  },
  halfRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  // Checkbox
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 12,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  checkBoxActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  checkMark: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: 'bold',
  },
  checkLabel: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 21,
  },

  // Step 2 sports
  sportGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
    marginBottom: 24,
  },
  sportCard: {
    width: '47.5%',
    height: 140,
    borderRadius: 16,
    overflow: 'hidden',
  },
  sportCardSelected: {
    borderWidth: 3,
    borderColor: colors.accent,
  },
  sportCardImage: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 14,
  },
  sportOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.38)',
    borderRadius: 13,
  },
  sportCheck: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sportLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },

  proximamenteBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  proximamenteText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },

  logrosInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    minHeight: 110,
    fontSize: 15,
    color: colors.textPrimary,
    marginTop: 4,
  },

  // Step 3 radio
  radioGroup: {
    marginBottom: 20,
  },
  radioQuestion: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 10,
    lineHeight: 20,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: colors.surface,
    borderRadius: 10,
    marginBottom: 6,
    gap: 12,
  },
  radioRowSelected: {
    backgroundColor: '#FFF5D6',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: colors.accent,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
  },
  radioLabel: {
    fontSize: 14,
    color: colors.textPrimary,
  },

  // Step 4 avatar
  avatarWrapper: {
    alignItems: 'center',
    marginTop: 48,
    marginBottom: 48,
  },
  avatarCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 160,
    height: 160,
    borderRadius: 80,
  },
  avatarPlusBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlusText: {
    color: colors.white,
    fontSize: 22,
    fontWeight: 'bold',
    lineHeight: 26,
  },
  avatarHint: {
    marginTop: 14,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },

  // Shared nav
  navRow: {
    flexDirection: 'row',
    gap: 0,
  },

  // Dropdown modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '60%',
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalOption: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  modalOptionText: {
    fontSize: 16,
    color: colors.textPrimary,
  },
  modalOptionSelected: {
    color: colors.accent,
    fontWeight: '600',
  },

  // Step 5: nivel revelado
  nivelScreen: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 80,
    paddingBottom: 48,
  },
  nivelCircle: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nivelStarWrapper: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nivelStarEmoji: {
    fontSize: 100,
    lineHeight: 120,
    textAlign: 'center',
  },
  nivelNumber: {
    position: 'absolute',
    fontSize: 36,
    fontWeight: 'bold',
    color: colors.primary,
    textAlign: 'center',
    top: 30,
  },
  nivelTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: colors.textPrimary,
    textAlign: 'center',
    marginTop: 36,
  },
  nivelSubtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 12,
  },
  nivelBtn: {
    position: 'absolute',
    bottom: 48,
    left: 32,
    right: 32,
    backgroundColor: colors.accent,
    borderRadius: 30,
    paddingVertical: 18,
    alignItems: 'center',
  },
  nivelBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
});