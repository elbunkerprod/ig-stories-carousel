# Pack Completo — Desglose de valor y spec para flyer (Instagram Story)

Fecha de análisis: 2026-12-17
Fuentes: páginas de servicio en www.elbunker.com.ar + API `posts.elbunker.com.ar/api/services` (source: `db`) + `ig-story/services.config.js` + `ig-calendar/ig-calendar.js`.

---

## 1. Catálogo individual (precios exactos, sitio = BD)

| Servicio | Precio individual | Incluye grabación | Incluido en Pack Completo |
|---|---|---|---|
| Mezcla y Master + Grabación | $150.000 | 4 horas de grabación + mezcla + master, WAV/MP3, 1 revisión | **Sí** (base del pack) |
| Beat Personalizado | $50.000 | — (2 revisiones, royalty-free, 5–7 días) | **Sí** |
| Video One Shot 4K | $75.000 | — (rodaje 1 día, color, MP4; sin viáticos) | **Sí** |
| Horas de grabación en estudio | $22.500 / hora (mín. 2h; promo 3×2: $45.000 por 3h) | Es solo grabación | **Sí, las horas extra** (ver §2) |
| Creación de Portada | $35.000 | — (2 revisiones, alta resolución) | **No** (excluido explícitamente) |
| Clases de Producción Musical | $180.000 / mes (8h mensuales, 4 encuentros de 2h) | — | **No** |
| **Pack Completo** | **$250.000** | 8 horas de grabación por producción + mezcla/master + beat + video 4K, entrega 7 días | — |

Verificación de consistencia sitio vs BD: **todos los precios coinciden** (mezcla $150.000, beat $50.000, video $75.000, horas $22.500, portada $35.000, clases $180.000/mes, pack $250.000). El pack en la BD (`pack-completo`, `precio: 250000`, `includedHours: 8`) **matchea los $250.000 del sitio**. Sin mismatch de precios.

## 2. Desglose calculado del Pack Completo

**Supuesto (declarado):** el pack incluye mezcla + mastering + **8 horas** de grabación. El servicio "Mezcla y Master + Grabación" ($150.000) ya trae **4 horas** de grabación. Las 4 horas adicionales del pack se valoran al precio de lista de horas sueltas: **$22.500/hora** (según regla de análisis; ver §5 para la alternativa con promo 3×2).

| # | Línea del desglose | Precio |
|---|---|---|
| 1 | Mezcla y Master + Grabación (incluye 4h de estudio) | $150.000 |
| 2 | 4 horas extra de grabación (8h del pack − 4h incluidas) × $22.500 | $90.000 |
| 3 | Beat personalizado | $50.000 |
| 4 | Video One Shot 4K | $75.000 |
| | **Total por separado (itemizado)** | **$365.000** |

## 3. Ahorro y cuotas

| Concepto | Valor |
|---|---|
| Total itemizado | $365.000 |
| Precio del pack | $250.000 |
| **Ahorro** | **$115.000** |
| **Ahorro %** | **31,5 %** (115.000 / 365.000 = 31,51 %) |
| 3 cuotas sin interés | **$83.333 por cuota** (250.000 / 3 = 83.333,33 → redondeo del sitio/tools: `Math.round`) |
| Total en cuotas | $249.999 (83.333 × 3; diferencia de $1 por redondeo) |
| Contado (convención tools, 10 % off) | **$225.000** (`DESCUENTO_CONTADO = 0.10` en ig-calendar.js) |
| Ahorro contado vs total en cuotas | $25.000 (campo `ahorro` del formato config) |

⚠ El descuento del 10 % por contado es una convención de marketing de las tools (ig-calendar). **El sitio NO lo publica**: la página del pack solo dice "Podés abonar el total o reservar mediante una seña del 50 %". Si el flyer lo publica, confirmar antes con Nehuen.

## 4. Sanity check vs. expectativa de ~$340.000

- **Número calculado: $365.000** (horas extra a precio de lista).
- La expectativa de ~$340.000 coincide casi exacto con **$342.500**, que se obtiene valorando las 4 horas extra con la **promo 3×2 del sitio**: 3 horas a $45.000 + 1 hora a $22.500 = $67.500 → 150.000 + 67.500 + 50.000 + 75.000 = **$342.500** (ahorro $92.500 = 27 %).
- Otra referencia posible: solo los 3 servicios base sin horas extra = $275.000 (ahorro $25.000 = 9,1 %).
- **Conclusión:** la diferencia se explica enteramente por cómo se valúan las horas extra (lista $22.500/h vs. promo 3×2 efectiva ~$16.875/h). Este spec usa el precio de lista ($365.000) como número principal, por ser el precio real de venta por hora en el sitio.

## 5. Copy blocks para el flyer (voseo, líneas cortas)

```
PACK COMPLETO
Tu canción, de principio a fin

Mezcla + Master + 4h de estudio — $150.000
4 horas extra de grabación — $90.000
Beat personalizado — $50.000
Video One Shot 4K — $75.000

Por separado: $365.000
Pack: $250.000
Ahorrás $115.000 (31,5%)

3 cuotas sin interés de $83.333
(Contado: $225.000 — confirmar si se publica el 10% off)

👉 CTA: "Lo quiero — Escribinos"  →  WhatsApp wa.me/542213643433
CTA alternativa: "Reservalo con seña (50%)"
```

Variante con horas a promo 3×2 (si se prefiere el número conservador):
`Por separado: $342.500` · `Ahorrás $92.500 (27%)`.

## 6. Objeto JS listo para pegar (formato `ig-story/services.config.js`)

Números calculados arriba. `precios` sigue la convención de `ig-calendar.cargarServiciosDelBunker()` (totalCuotas = precio real de BD; cuota = round(total/cuotas); contado = precio × 0,9; ahorro = totalCuotas − contado). `desglose` es el campo extra para render itemizado.

```js
export const PACK_FLYER = {
  id: 'pack-completo',
  nombre: 'Pack Completo',
  slug: 'pack-completo',
  icon: '📦',
  descripcion: 'Todo lo que necesitás para tu canción: mezcla, master, beat personalizado, video one shot 4K y 8 horas de grabación por producción.',
  precios: {
    contado: 225000,      // 10% off (DESCUENTO_CONTADO de ig-calendar; el sitio no lo publica — confirmar)
    cuotas: 3,            // 3 cuotas sin interés
    cuota: 83333,         // round(250000 / 3)
    totalCuotas: 250000,  // precio real de la BD (83.333 × 3 = 249.999 por redondeo)
    ahorro: 25000,        // ahorro por pagar contado vs total en cuotas (convención config)
    moneda: 'ARS',
  },
  caracteristicas: [
    'Mezcla y mastering profesional.',
    '8 horas de grabación por cada producción completa.',
    'Beat personalizado original.',
    'Video one shot 4K (un solo día de rodaje).',
    'Entrega completa en 7 días.',
  ],
  template: {
    headline: 'Pack Completo',
    subline: 'Por separado $365.000 — en el pack $250.000. Ahorrás $115.000.',
    cta: 'Lo quiero — Escribinos',
    promoText: '3 cuotas sin interés',
    template: 'servicio-precio',
    theme: 'dark',
  },
  // Campo extra: desglose itemizado para render del flyer
  desglose: [
    { servicio: 'Mezcla y Master + Grabación (incluye 4h de estudio)', precio: 150000 },
    { servicio: '4 horas extra de grabación (8h del pack − 4h) × $22.500', precio: 90000 },
    { servicio: 'Beat personalizado', precio: 50000 },
    { servicio: 'Video One Shot 4K', precio: 75000 },
  ],
  // Ahorro del pack vs itemizado (distinto de precios.ahorro, que es el descuento contado)
  ahorroVsIndividual: 115000,
  ahorroVsIndividualPct: 31.5,
};
```

## 7. Inconsistencias de datos encontradas

1. **`ig-story/services.config.js` está desactualizado**: contiene un catálogo legacy que NO corresponde al sitio/BD actual (Mezcla $38.000/$45.000, Mastering $18.000/$20.000, Producción $120.000/$132.000, Pack Mix+Master $48.000/$54.000, Stems $32.000/$36.000, Edición vocal $15.000/$16.500). Solo se usa como fallback cuando la BD no responde (`source: 'config'`). Ningún precio de ese archivo coincide con los actuales.
2. **`ig-calendar.js` tiene `const PACK = 'mezcla-mastering'`**: apunta al pack legacy del config local, no al `pack-completo` real de la BD. Los eventos de calendario (Hot Sale, Día del Amigo, Cyber Week, etc.) usarían el pack equivocado si la BD falla.
3. **Doble concepto de "ahorro"**: en el formato config, `precios.ahorro` = descuento por contado (totalCuotas − contado = $25.000). En el flyer, "Ahorrás" = pack vs itemizado ($115.000). No mezclarlos en la tarjeta.
4. **Descuento contado del 10 %**: es ajuste de marketing de las tools; el sitio no lo menciona (solo ofrece seña del 50 %). Confirmar antes de publicarlo.
5. **Condiciones de pago distintas por servicio**: Pack y Mezcla aceptan seña del 50 %; Beat, Video, Portada y Horas requieren pago total. El video además se abona 100 % adelantado.
6. **Horas extra**: el pack da 8h pero el servicio de mezcla trae 4h; el valor de las 4h extra depende del criterio (lista $90.000 vs promo 3×2 $67.500). Declarado en §2 y §4.
7. **Redondeo de cuotas**: $83.333 × 3 = $249.999 ≠ $250.000. El sitio redondea hacia abajo la cuota; la diferencia de $1 es cosmética pero conviene saberla para la línea legal ("Total $249.999" o "$250.000").
8. **Sitio vs BD**: sin mismatch de precios. `?all=1` devuelve el mismo catálogo (7 servicios, todos `publicado: true`, `source: db`).
