// Valores por defecto del compositor de carruseles (1080x1350, safe square 1080x1080).
export const CAROUSEL_STYLES = [
  { value: 'impacto', label: 'Impacto' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'split', label: 'Split' },
  { value: 'poster', label: 'Poster' },
];

// Cada par termina donde empieza el siguiente: el slide N cierra con el color
// con el que abre el slide N+1. Eso da continuidad al recorrer el carrusel.
export const FLOW_PALETTES = {
  dark: [
    ['#090909', '#0a0a0a'],
    ['#0a0a0a', '#090909'],
    ['#0d0d0d', '#111111'],
    ['#111111', '#0d0d0d'],
  ],
  light: [
    ['#f4f0e9', '#edeae5'],
    ['#edeae5', '#f4eae6'],
    ['#f4eae6', '#eaf0ea'],
    ['#eaf0ea', '#f4f0e9'],
  ],
};

export const DEFAULT_CAROUSEL = {
  brand: 'El Búnker',
  footer: '@elbunkerprod',
  web: 'www.elbunker.com.ar',
  theme: 'dark',
  flow: true,
  compare: false,
  overlay: 58,
  grain: true,
  guides: false,
  imageBW: false,
  slides: [
    {
      title: 'PODRÍAS ESTAR JUGANDO AL GTA',
      description: 'Y podrías jugar a ser millonario',
      image: '',
      image2: '',
      style: 'split',
      splitFlip: false,
      focusX: 50,
      focusY: 50,
      zoom: 100,
    },
    {
      title: 'PERO ESTÁS JUGANDO AL FL 24 PARA SALIR EN LA RADIO DEL GTA VII',
      description: 'María Becerra representa a Argentina en GTA VI',
      image: '',
      image2: '',
      style: 'split',
      splitFlip: true,
      focusX: 50,
      focusY: 50,
      zoom: 100,
    },
  ],
};

export function makeSlide(patch = {}) {
  return {
    title: '',
    description: '',
    image: '',
    image2: '',
    style: 'impacto',
    splitFlip: false,
    focusX: 50,
    focusY: 50,
    zoom: 100,
    ...patch,
  };
}
