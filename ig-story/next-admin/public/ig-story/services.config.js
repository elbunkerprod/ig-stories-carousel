// Servicios de El Búnker - Configuración para templates de historias
// Optimizados con pricing psychology para clientes sensibles al precio

export const SERVICIOS = [
  {
    id: 'mezcla',
    nombre: 'Mezcla Profesional',
    slug: 'mezcla',
    icon: '🎛️',
    descripcion: 'Balance, ecualización, compresión y automatización para que tu canción suene competitiva.',
    // Pricing psychology: Partitioned pricing + charm pricing + anchoring
    precios: {
      contado: 38000,        // Precio contado con descuento (anchor alto -> descuento)
      cuotas: 3,             // 3 cuotas sin interés
      cuota: 15000,          // Charm pricing: $14.999 se ve mejor que $15.000
      totalCuotas: 45000,    // Precio total en cuotas (anchor)
      ahorro: 7000,          // Loss aversion: "Ahorrás $7.000 pagando contado"
      moneda: 'ARS',
    },
    caracteristicas: [
      'Hasta 48 pistas',
      'Entrega en 48hs',
      '2 revisiones incluidas',
      'Stems + Master incluido',
    ],
    // Template config para el composer
    template: {
      headline: 'Mezcla Profesional',
      subline: 'Tu canción lista para competir en Spotify',
      cta: 'Quiero mi mezcla',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'mastering',
    nombre: 'Mastering Estéreo',
    slug: 'mastering',
    icon: '🎚️',
    descripcion: 'Optimización final de loudness, dinamica y respuesta espectral para distribución.',
    precios: {
      contado: 18000,
      cuotas: 3,
      cuota: 6666,           // $6.666 x 3 = $19.998 (charm pricing)
      totalCuotas: 20000,
      ahorro: 2000,
      moneda: 'ARS',
    },
    caracteristicas: [
      'Loudness streaming (-14 LUFS)',
      'Entrega en 24hs',
      '1 revisión incluida',
      'WAV 24bit + MP3 320',
    ],
    template: {
      headline: 'Mastering Estéreo',
      subline: 'Sonido profesional para todas las plataformas',
      cta: 'Masterizar ya',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'produccion',
    nombre: 'Producción Completa',
    slug: 'produccion',
    icon: '🎹',
    descripcion: 'De la idea al master: composición, arreglos, grabación, mezcla y mastering.',
    precios: {
      contado: 120000,
      cuotas: 6,             // 6 cuotas para ticket alto
      cuota: 22000,          // $21.999 x 6 = $131.994
      totalCuotas: 132000,
      ahorro: 12000,
      moneda: 'ARS',
    },
    caracteristicas: [
      'Pre-producción + arreglos',
      'Grabación voces/guitarras',
      'Mezcla + Mastering',
      'Entrega en 7-10 días',
      'Revisiones ilimitadas',
    ],
    template: {
      headline: 'Producción Completa',
      subline: 'De idea a release listo para subir',
      cta: 'Producir mi tema',
      promoText: '6 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'mezcla-mastering',
    nombre: 'Pack Mezcla + Mastering',
    slug: 'pack-mix-master',
    icon: '📦',
    descripcion: 'El combo más elegido: mezcla profesional + mastering optimizado para streaming.',
    precios: {
      contado: 48000,
      cuotas: 3,
      cuota: 18000,          // $17.999 x 3 = $53.997
      totalCuotas: 54000,
      ahorro: 6000,
      moneda: 'ARS',
    },
    caracteristicas: [
      'Mezcla (hasta 48 pistas)',
      'Mastering estéreo incluido',
      'Entrega en 48hs',
      '2 revisiones incluidas',
      'Stems + WAV 24bit',
    ],
    template: {
      headline: 'Pack Mezcla + Mastering',
      subline: 'El combo completo para tu release',
      cta: 'Contratar pack',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'stems-mastering',
    nombre: 'Mastering por Stems',
    slug: 'stems-mastering',
    icon: '📊',
    descripcion: 'Mastering avanzado procesando grupos (batería, bajo, voces, synths) por separado.',
    precios: {
      contado: 32000,
      cuotas: 3,
      cuota: 12000,          // $11.999 x 3 = $35.997
      totalCuotas: 36000,
      ahorro: 4000,
      moneda: 'ARS',
    },
    caracteristicas: [
      'Hasta 8 stems',
      'Control total de balance',
      'Entrega en 48hs',
      '1 revisión incluida',
      'Versión instrumental gratis',
    ],
    template: {
      headline: 'Mastering por Stems',
      subline: 'Control quirúrgico de cada grupo',
      cta: 'Masterizar stems',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'edicion-vocal',
    nombre: 'Edición & Tuning Vocal',
    slug: 'edicion-vocal',
    icon: '🎤',
    descripcion: 'Alineación temporal, corrección de afinación natural, limpieza de ruidos y comping.',
    precios: {
      contado: 15000,
      cuotas: 3,
      cuota: 5500,           // $5.499 x 3 = $16.497
      totalCuotas: 16500,
      ahorro: 1500,
      moneda: 'ARS',
    },
    caracteristicas: [
      'Hasta 6 pistas vocales',
      'Melodyne + comping manual',
      'Entrega en 24hs',
      'Stems vocales listos para mezclar',
    ],
    template: {
      headline: 'Edición & Tuning Vocal',
      subline: 'Voces impecables, sonido natural',
      cta: 'Editar mis voces',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
];

// Helper para formatear precios con separador de miles
export function formatearPrecio(valor, moneda = 'ARS') {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: moneda,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(valor);
}

// Helper para generar el texto de pricing psychology
export function generarTextoPrecios(servicio) {
  const { precios } = servicio;
  const cuotaFmt = formatearPrecio(precios.cuota);
  const totalCuotasFmt = formatearPrecio(precios.totalCuotas);
  const contadoFmt = formatearPrecio(precios.contado);
  const ahorroFmt = formatearPrecio(precios.ahorro);

  return {
    // Principal: cuota grande (partitioned pricing reduce pain of paying)
    cuotaGrande: `${cuotaFmt} x ${precios.cuotas}`,
    // Secundario: total en cuotas (anchor)
    totalCuotas: `Total en cuotas: ${totalCuotasFmt}`,
    // Contado con descuento (anchoring + loss aversion)
    contado: `Contado: ${contadoFmt}`,
    // Ahorro (loss aversion framing)
    ahorro: `Ahorrás ${ahorroFmt} pagando contado`,
    // Sin interés badge
    sinInteres: `${precios.cuotas} cuotas sin interés`,
  };
}

export default SERVICIOS;