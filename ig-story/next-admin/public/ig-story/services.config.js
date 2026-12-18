// Servicios de El Búnker — catálogo REAL (sincronizado con bunker.service_catalog, dic 2026).
// Fuente de verdad en runtime: /api/services (Neon). Este archivo es el fallback offline.
// Convención de precios: totalCuotas = precio real; cuota = round(total/cuotas);
// contado = 10% off (convención de marketing de las tools; el sitio solo ofrece seña 50% — confirmar).

export const SERVICIOS = [
  {
    id: 'mezcla-y-master-grabacion',
    nombre: 'Mezcla y Master + Grabación',
    slug: 'mezcla-y-master-grabacion',
    icon: '🎛️',
    descripcion: '4 horas de grabación en estudio, mezcla multi-track, mastering final y entrega en WAV/MP3.',
    beatsCatalog: true,
    precios: { contado: 135000, cuotas: 3, cuota: 50000, totalCuotas: 150000, ahorro: 15000, moneda: 'ARS' },
    caracteristicas: [
      '4 horas de grabación en estudio.',
      'Mezcla multi-track profesional.',
      'Mastering final optimizado.',
      'Entrega en WAV/MP3.',
      '1 revisión gratuita.',
    ],
    template: {
      headline: 'Mezcla y Master + Grabación',
      subline: 'Tu canción lista para competir en plataformas',
      cta: 'Quiero mi mezcla',
      ctaText: 'Pagá en 3 cuotas sin interés con MercadoPago. Elegí 3 cuotas al pagar y no tenés recargos.',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'beat-personalizado',
    nombre: 'Beat Personalizado',
    slug: 'beat-personalizado',
    icon: '🎹',
    descripcion: 'Beat original 100% royalty-free, estilo a elección, hasta 2 revisiones.',
    beatsCatalog: true,
    precios: { contado: 45000, cuotas: 3, cuota: 16667, totalCuotas: 50000, ahorro: 5000, moneda: 'ARS' },
    caracteristicas: [
      'Beat original 100% royalty-free.',
      'Estilo a elección (trap, reggaetón, drill, etc.).',
      'Hasta 2 revisiones.',
      'Track separado (stems) opcional.',
      'Entrega en 5–7 días hábiles.',
    ],
    template: {
      headline: 'Beat Personalizado',
      subline: 'Original, royalty-free, a tu estilo',
      cta: 'Pedir mi beat',
      ctaText: 'Mandá "BEAT" por DM para empezar a trabajar',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'video-one-shot-4k',
    nombre: 'Video One Shot 4K',
    slug: 'video-one-shot-4k',
    icon: '🎥',
    descripcion: 'Rodaje un día en 4K, corrección de color profesional y títulos opcionales.',
    precios: { contado: 67500, cuotas: 3, cuota: 25000, totalCuotas: 75000, ahorro: 7500, moneda: 'ARS' },
    caracteristicas: [
      'Grabación en 4K (one shot).',
      'Corrección de color profesional.',
      'Títulos y créditos 2D (opcional).',
      'Entrega en MP4 optimizado.',
      'Ideal para redes sociales.',
    ],
    template: {
      headline: 'Video One Shot 4K',
      subline: 'Un día de rodaje, video profesional',
      cta: 'Reservar rodaje',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'horas-de-grabacion',
    nombre: 'Horas de grabación en estudio',
    slug: 'horas-de-grabacion',
    icon: '🎙️',
    descripcion: 'Grabación en estudio con monitoreo en vivo y premezcla. Mínimo 2 horas. Promo 3×2: 3 horas al precio de 2.',
    beatsCatalog: true,
    precioPorHora: true,
    horasMinimas: 2,
    // Promo permanente 3×2: 3 horas al precio de 2. Precio de lista de 3 horas = 3 × $22.500 = $67.500.
    promo3x2: { horas: 3, precio: 45000, precioSinPromo: 67500, ahorro: 22500, ahorroPct: 33.3 },
    // Base de referencia: mínimo 2 horas (2 × $22.500 = $45.000 de lista / $40.500 al contado).
    precios: { contado: 40500, cuotas: 3, cuota: 15000, totalCuotas: 45000, ahorro: 4500, moneda: 'ARS' },
    caracteristicas: [
      'Mínimo 2 horas de grabación.',
      'Promo 3×2: 3 horas por el precio de 2.',
      'Monitoreo en vivo con efectos.',
      'Premezcla para escucha.',
      'No incluye beat, mezcla ni mastering.',
    ],
    template: {
      headline: 'Horas de grabación',
      subline: 'Estudio profesional · mínimo 2 horas · promo 3×2',
      cta: 'Reservar horas',
      promoText: 'Promo 3×2',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'creacion-de-portada',
    nombre: 'Creación de Portada',
    slug: 'creacion-de-portada',
    icon: '🎨',
    descripcion: 'Diseño original y personalizado de portada, alta resolución, hasta 2 revisiones.',
    precios: { contado: 31500, cuotas: 3, cuota: 11667, totalCuotas: 35000, ahorro: 3500, moneda: 'ARS' },
    caracteristicas: [
      'Diseño original y personalizado.',
      'Hasta 2 revisiones.',
      'Entrega en alta resolución.',
      'Formatos para redes y plataformas.',
    ],
    template: {
      headline: 'Creación de Portada',
      subline: 'Tu lanzamiento, bien presentado',
      cta: 'Pedir mi portada',
      ctaText: 'Enviame "portada" por DM y explicame tu idea para empezar',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'clases-de-produccion-musical',
    nombre: 'Clases de Producción Musical',
    slug: 'clases-de-produccion-musical',
    icon: '🎓',
    descripcion: '8 horas al mes, 4 encuentros de 2 horas, material de estudio incluido.',
    precios: { contado: 162000, cuotas: 3, cuota: 60000, totalCuotas: 180000, ahorro: 18000, moneda: 'ARS' },
    caracteristicas: [
      '8 horas al mes.',
      '4 encuentros mensuales de 2 horas.',
      'Material de estudio incluido.',
      'Seguimiento personalizado.',
    ],
    template: {
      headline: 'Clases de Producción',
      subline: 'Aprendé producción con un pro',
      cta: 'Quiero mis clases',
      ctaText: 'Mandá INFO por DM y empezá a producir esta semana',
      promoText: '3 cuotas sin interés',
      template: 'servicio-precio',
      theme: 'dark',
    },
  },
  {
    id: 'pack-completo',
    nombre: 'Pack Completo',
    slug: 'pack-completo',
    icon: '📦',
    descripcion: 'Todo lo que necesitás para tu canción: mezcla, master, beat personalizado, video one shot 4K y 8 horas de grabación por producción.',
    beatsCatalog: true,
    precios: { contado: 225000, cuotas: 3, cuota: 83333, totalCuotas: 250000, ahorro: 25000, moneda: 'ARS' },
    caracteristicas: [
      'Mezcla y mastering profesional.',
      '8 horas de grabación por cada producción completa.',
      'Beat personalizado original.',
      'Video one shot 4K (un solo día de rodaje).',
      'Entrega completa en 7 días.',
    ],
    template: {
      headline: 'Pack Completo',
      subline: 'Por separado $365.000 — en el pack $250.000',
      cta: 'Lo quiero',
      promoText: '3 cuotas sin interés',
      keyword: 'PACK',
      template: 'servicio-precio',
      theme: 'dark',
    },
    // Desglose real para el flyer (ver docs/pack-flyer-spec.md)
    desglose: [
      { servicio: 'Mezcla y Master + Grabación (incluye 4h de estudio)', precio: 150000 },
      { servicio: '4 horas extra de grabación (8h del pack − 4h) × $22.500', precio: 90000 },
      { servicio: 'Beat personalizado', precio: 50000 },
      { servicio: 'Video One Shot 4K', precio: 75000 },
    ],
    ahorroVsIndividual: 115000,
    ahorroVsIndividualPct: 31.5,
  },
];

// Flyer del Pack Completo: desglose itemizado + ahorro (distinto de precios.ahorro,
// que es el descuento por contado). Números calculados en docs/pack-flyer-spec.md.
export const PACK_FLYER = {
  ...SERVICIOS.find((s) => s.id === 'pack-completo'),
  headline: 'Pack Completo',
  totalIndividual: 365000,
  cta: 'Lo quiero',
};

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
    cuotaGrande: `${cuotaFmt} × ${precios.cuotas}`,
    totalCuotas: `Total en cuotas: ${totalCuotasFmt}`,
    contado: `Contado: ${contadoFmt}`,
    ahorro: `Ahorrás ${ahorroFmt} pagando contado`,
    sinInteres: `${precios.cuotas} cuotas sin interés`,
  };
}

export default SERVICIOS;