/**
 * <ig-beat-video>
 *
 * Compositor estilo Instagram Reels Player.
 * Exporta MP4 1080x1920 30fps H.264/AAC via render offline (WebCodecs).
 *
 * Layout (lienzo 1080x1920): zona segura util y 220..1420, x 80..920.
 * Zonas que tapa la UI de IG:
 *  - arriba 0..220 (barra de estado + flecha + boton +)
 *  - abajo 1450..1920 (usuario, caption, audio y barra inferior)
 *  - columna derecha x 920..1080 (like/comentarios/compartir/guardar)
 */

const SANS =
  '"Segoe UI Variable Display", "Segoe UI", Inter, system-ui, -apple-system, Arial, sans-serif';
const MONO = '"Cascadia Mono", Consolas, "Courier New", monospace';
const BRAND_FONT = "VertigoFLF";
const LINK_BLUE = "#5AA9FF";
// mp.webp (550x550) tiene mucho relleno transparente alrededor del logo:
// recortamos al contenido real (bounding box medido) para que se vea grande y nítido.
const MP_LOGO_CROP = { sx: 6, sy: 206, sw: 538, sh: 138 };
const MP_LOGO_AR = MP_LOGO_CROP.sw / MP_LOGO_CROP.sh;
const ACCENT = "#ffffff";
const ACCENT_GLOW = "#ffffff";
const WHITE = "#fafafa";
const LIGHT = "#a3a3a3";
const MID = "#737373";
const DIM = "#525252";
const BLACK = "#090909";
const CARD = "#141416";
const MP_WHITE = "#fafafa";
const MP_TEXT = "#111111";
const MP_LOCK = "#8a8a8a";

const ASPECTS = {
  "9:16": {
    W: 1080,
    H: 1920,
    safe: { top: 220, bottom: 1420, right: 920 },
    margin: 80,
    // Marca "El Búnker" entre "Pago seguro" (~1322) y los checks (~1512):
    // centrada en ese hueco, ya no al pie (en la portada se recortaba).
    logoTop: 1400,
    logoSize: 42,
    // Cover: 220..650 (430x430 centrada). Se achicó un poco y el bloque
    // título+meta subió para dejar libre la zona donde IG muestra el icono de
    // mute (al pausar) sobre el centro (~y 840-900).
    coverTop: 220,
    coverSize: 430,
    coverRadius: 20,
    // Título 665..~783 + meta ~793..813: ARRIBA del botón de pausa (y=1013)
    // y ARRIBA del icono de mute de IG que tapaba el "140 BPM" (antes en 858).
    metaTop: 793,
    titleTop: 665,
    infoTop: 793,
    titleSize: 56,
    titleMin: 36,
    titleMaxLines: 2,
    titleMaxWidth: 760,
    genreSize: 18,
    genreTracking: 4,
    metaSize: 20,
    metaGap: 8,
    metaBelowTitleGap: 10,
    // Waveform y timeline DEBAJO del botón de pausa (círculo 958..1098) y
    // libres del icono de mute que IG muestra al pausar arriba del play
    // (~830..920). Antes estaban en 900..981 y los pisaba el play/mute.
    waveTop: 1116,
    waveHeight: 40,
    waveBars: 72,
    waveGap: 3,
    // Margen simétrico: izquierda 160 = derecha 160 (extremo derecho en 920,
    // libre de la columna de iconos de IG que ocupa x 920..1080).
    waveMarginLeft: 160,
    waveMarginRight: 80,
    waveSafeRight: 920,
    // Progress bar
    progressTop: 1191,
    progressHeight: 6,
    // Time labels (se alinean a los extremos reales de la barra)
    timeSize: 18,
    timeOffsetY: -18,
    // Botón pausa (IG overlay): centro en y=1020 (ajuste fino tras probar 1024).
    // Su círculo (950..1090) cubre la timeline (975..981) sin tapar la waveform
    // (900..940), igual que el play real de IG.
    playCenterX: 540,
    playCenterY: 1020,
    playRadius: 70,
    // Columna de acciones de IG (lado derecho)
    actionsX: 998,
    actionsTop: 1320,
    actionGap: 92,
    actionIconSize: 44,
    // Controls deprecated (la columna derecha es HTML)
    padCenterX: 540,
    padRightX: 920,
    padLeftX: 120,
    padCenterY: 1280,
    padButtonSize: 56,
    // Chip 2x / MANTENER: lado izquierdo, dentro de la zona segura.
    // Centro x=132 (radio 36) => borde izq 96, dentro del margen de 80.
    speedX: 132,
    speedY: 1345,
    speedRadius: 36,
    speedLabelSize: 16,
    speedLabelGap: 12,
    playY: null,
    // "Escuchá el beat completo..." abajo, fuera de la zona segura, arriba del logo.
    bioBottomTop: 1585,
    bioTop: 1585,
    bioSize: 20,
    bioOffset: 10,
    // Botón Mercado Pago (1220..1288) + "Pago seguro" (~1304..1322), solos dentro
    // de la zona segura (sin checks encima, así no se pisan).
    // Checks FUERA de la zona segura, arriba de la info (1585):
    //   centros 1520/1538/1556 => ocupan ~1512..1564.
    // Ancho 600 (centrado) => x 240..840, lejos del chip 2x (x<=180).
    mpPointsTop: 1520,
    mpPointSize: 15,
    mpPointGap: 18,
    mpTop: 1220,
    mpBtnWidth: 600,
    mpBtnHeight: 68,
    mpBtnRadius: 12,
    mpTextSize: 26,
    mpLogoHeight: 36,
    mpGap: 20,
    mpLockSize: 18,
    mpSafeGap: 16,
  },
  "4:5": {
    W: 1080,
    H: 1350,
    safe: { top: 100, bottom: 1240, right: 920 },
    margin: 80,
    // Marca entre "Pago seguro" (~996) y los checks (~1198), centrada en el hueco
    // (antes estaba al pie y se recortaba en la portada).
    logoTop: 1080,
    logoSize: 32,
    // Cover: 120..480 (360x360 centrada).
    coverTop: 120,
    coverSize: 360,
    coverRadius: 16,
    // Título debajo del botón de pausa; meta debajo del título.
    metaTop: 748,
    titleTop: 650,
    infoTop: 748,
    titleSize: 42,
    titleMin: 28,
    titleMaxLines: 2,
    titleMaxWidth: 760,
    genreSize: 15,
    genreTracking: 4,
    metaSize: 16,
    metaGap: 8,
    metaBelowTitleGap: 8,
    // Waveform/progreso debajo del bloque título+meta.
    waveTop: 795,
    waveHeight: 30,
    waveBars: 60,
    waveGap: 3,
    // Margen simétrico: izquierda 160 = derecha 160 (extremo derecho en 920,
    // libre de la columna de iconos de IG que ocupa x 920..1080).
    waveMarginLeft: 160,
    waveMarginRight: 80,
    waveSafeRight: 920,
    progressTop: 860,
    progressHeight: 5,
    timeSize: 15,
    timeOffsetY: -16,
    playCenterX: 540,
    playCenterY: 575,
    playRadius: 50,
    actionsX: 998,
    actionsTop: 1020,
    actionGap: 78,
    actionIconSize: 38,
    padCenterX: 540,
    padRightX: 920,
    padLeftX: 120,
    padCenterY: 1130,
    padButtonSize: 44,
    // Chip 2x / MANTENER: lado izquierdo, dentro de la zona segura.
    // Centro x=126 (radio 30) => borde izq 96; label ~81..171.
    speedX: 126,
    speedY: 1105,
    speedRadius: 30,
    speedLabelSize: 14,
    speedLabelGap: 8,
    playY: null,
    // "Escuchá el beat completo..." abajo, fuera de la zona segura, arriba del logo.
    bioBottomTop: 1258,
    bioTop: 1258,
    bioSize: 17,
    bioOffset: 10,
    // mpTop=905 -> botón 905..969; "Pago seguro" ~981..996 (sin checks encima);
    // checks FUERA de la zona segura, arriba de la info:
    //   centros 1205/1223/1241 => ocupan ~1198..1248; bio 1258.
    mpPointsTop: 1205,
    mpPointSize: 13,
    mpPointGap: 18,
    mpTop: 905,
    mpBtnWidth: 600,
    mpBtnHeight: 64,
    mpBtnRadius: 12,
    mpTextSize: 24,
    mpLogoHeight: 32,
    mpGap: 18,
    mpLockSize: 15,
    mpSafeGap: 12,
  },
};

const PAUSE_STORE_KEY = "bunker:beat-video:pause:v2";

function loadPauseStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(PAUSE_STORE_KEY) || "null");
    if (raw && typeof raw === "object") {
      return {
        offsets: raw.offsets && typeof raw.offsets === "object" ? raw.offsets : {},
        locked: !!raw.locked,
      };
    }
  } catch {}
  return { offsets: {}, locked: false };
}

const DEFAULT_CONFIG = {
  aspect: "9:16",
  duration: 25,
  offset: 0,
  bpm: 136,
  brand: "El Búnker",
  handle: "@elbunkerprod",
  web: "www.elbunker.com.ar",
  showVisualizer: true,
  grain: true,
  fadeOut: true,
  monitor: false,
  showMercadoPago: true,
};

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function easeOutCubic(v) { const t = clamp(v, 0, 1); return 1 - (1 - t) ** 3; }
function formatTime(s) { const t = Math.max(0, Math.floor(s || 0)); return `${Math.floor(t/60)}:${String(t%60).padStart(2,"0")}`; }

async function loadFont(family, url) {
  try {
    const face = new FontFace(family, `url(${new URL(url, import.meta.url).href})`);
    await face.load(); document.fonts.add(face);
  } catch (e) { console.warn(`Font ${family} failed`, e); }
}

function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.min(r, w/2, h/2);
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x+r, y);
  ctx.arcTo(x+w, y, x+w, y+h, r);
  ctx.arcTo(x+w, y+h, x, y+h, r);
  ctx.arcTo(x, y+h, x, y, r);
  ctx.arcTo(x, y, x+w, y, r);
  ctx.closePath();
}

function measure(ctx, t) { return ctx.measureText(t).width; }

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = []; let line = "";
  const pushLong = w => { let c=""; for(const ch of w){ if(measure(ctx,c+ch)>maxWidth&&c){lines.push(c);c=ch;}else c+=ch;} line=c; };
  for(const w of words){ const c=line?`${line} ${w}`:w; if(measure(ctx,c)<=maxWidth){line=c;continue;} if(line){lines.push(line);line="";} if(measure(ctx,w)<=maxWidth)line=w;else pushLong(w); }
  if(line)lines.push(line); return lines.length?lines:[""];
}

function fitTitle(ctx, text, maxWidth, maxLines, start, min) {
  for(let s=start;s>=min;s-=2){ ctx.font=`900 ${s}px ${SANS}`; const l=wrapText(ctx,text,maxWidth); if(l.length<=maxLines)return{size:s,lines:l}; }
  ctx.font=`900 ${min}px ${SANS}`; let l=wrapText(ctx,text,maxWidth);
  if(l.length>maxLines){ const k=l.slice(0,maxLines); let last=k[k.length-1]; while(last.length>1&&measure(ctx,`${last}…`)>maxWidth)last=last.slice(0,-1).trimEnd(); k[k.length-1]=`${last}…`; return{min,lines:k}; }
  return{min,lines:l};
}

function makeNoiseTile(sz=180){ const c=document.createElement("canvas");c.width=c.height=sz;const x=c.getContext("2d");const d=x.createImageData(sz,sz);for(let i=0;i<d.data.length;i+=4){const v=120+Math.random()*135;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=Math.random()*22;}x.putImageData(d,0,0);return c; }

function encodeWavBlob(buf, sec) {
  const ch=Math.min(2,buf.numberOfChannels), sr=buf.sampleRate, fr=Math.max(1,Math.round(sec*sr)), bps=2, ds=fr*ch*bps;
  const ab=new ArrayBuffer(44+ds), dv=new DataView(ab);
  const wt=(o,t)=>{for(let i=0;i<t.length;i++)dv.setUint8(o+i,t.charCodeAt(i));};
  wt(0,"RIFF");dv.setUint32(4,36+ds,true);wt(8,"WAVE");wt(12,"fmt ");dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,ch,true);dv.setUint32(24,sr,true);dv.setUint32(28,sr*ch*bps,true);dv.setUint16(32,ch*bps,true);dv.setUint16(34,16,true);wt(36,"data");dv.setUint32(40,ds,true);
  const src=[];for(let i=0;i<ch;i++)src.push(buf.getChannelData(Math.min(i,buf.numberOfChannels-1)));
  let o=44;for(let f=0;f<fr;f++)for(let c=0;c<ch;c++){const s=clamp(src[c][f]??0,-1,1);dv.setInt16(o,Math.round(s*0x7fff),true);o+=2;}
  return new Blob([ab],{type:"audio/wav"});
}

const H264_CODECS = ["avc1.640028","avc1.64002a","avc1.640033","avc1.4D4028","avc1.42E028","avc1.42E02a"];

/**
 * Convierte NAL units de formato Annex B (start codes 0x00000001/0x000001)
 * a formato AVCC (length-prefixed: 4 bytes size + NAL data).
 * Requerido por mp4-muxer cuando codec="avc".
 */
function annexBToAvcc(annexB) {
  const nalUnits = [];
  let i = 0;
  const len = annexB.length;
  
  // Buscar start codes (0x000001 o 0x00000001)
  while (i < len) {
    // Saltar ceros iniciales
    while (i < len && annexB[i] === 0) i++;
    if (i >= len) break;
    
    // Verificar start code
    if (i + 3 < len && annexB[i] === 0 && annexB[i+1] === 0 && annexB[i+2] === 1) {
      i += 3; // 0x000001
    } else if (i + 4 < len && annexB[i] === 0 && annexB[i+1] === 0 && annexB[i+2] === 0 && annexB[i+3] === 1) {
      i += 4; // 0x00000001
    } else {
      i++;
      continue;
    }
    
    // Encontrar siguiente start code o fin
    let start = i;
    while (i < len) {
      if (i + 3 < len && annexB[i] === 0 && annexB[i+1] === 0 && annexB[i+2] === 1) break;
      if (i + 4 < len && annexB[i] === 0 && annexB[i+1] === 0 && annexB[i+2] === 0 && annexB[i+3] === 1) break;
      i++;
    }
    const nalData = annexB.subarray(start, i);
    if (nalData.length > 0) {
      nalUnits.push(nalData);
    }
  }
  
  // Construir AVCC: cada NAL = 4 bytes length (big-endian) + NAL data
  const totalSize = nalUnits.reduce((sum, n) => sum + 4 + n.length, 0);
  const avcc = new Uint8Array(totalSize);
  let offset = 0;
  for (const nal of nalUnits) {
    avcc[offset++] = (nal.length >>> 24) & 0xFF;
    avcc[offset++] = (nal.length >>> 16) & 0xFF;
    avcc[offset++] = (nal.length >>> 8) & 0xFF;
    avcc[offset++] = nal.length & 0xFF;
    avcc.set(nal, offset);
    offset += nal.length;
  }
  return avcc;
}

/**
 * Extrae los chunks de configuración (SPS/PPS) de los chunks del encoder.
 * En formato AVCC, estos van en el primer chunk tipo "config".
 */
function extractConfigChunks(chunks) {
  return chunks.filter(c => c.type === "config");
}

export class BeatVideoComposer extends HTMLElement {
  constructor() {
    super(); this.attachShadow({mode:"open"});
    this.config={...DEFAULT_CONFIG};
    this._pauseStore=loadPauseStore();
    this._pauseAdjust=false;
    this._dragPause=null;
    this.beat=null; this.cover=null; this.ready=false; this.playing=false; this.recording=false;
    this.guides=true; this._amp=0; this._raf=0; this._noise=[]; this._built=false;
    this._mediaNode=null; this._audioUrl=null; this._decodedAudio=null; this._decodedUrl=null;
    this._waveformData=null; this._bg=null; this._glow=null;
    this._readyPromise=new Promise(r=>this._resolveReady=r);
    
    // New state for enhanced controls
    this._liked = false;
    this._likeAnim = 0; // 0-1 for heart animation
    this._infoOpen = false;
    this._commentsOpen = false;
    this._comments = [
      {user:"necu", text:"Este beat es fuego 🔥", time:"2h"},
      {user:"prod_by_jose", text:"Los hats están increíbles", time:"4h"},
      {user:"beatmaker_99", text:"¿Dónde consigo la licencia?", time:"5h"},
    ];
    this._showActions = false; // right action bar visibility
  }

  async connectedCallback() {
    if(this._built)return; this._built=true;
    const st=document.createElement("style");st.textContent=`
      :host{display:block}canvas{display:block;width:100%;height:auto;border-radius:14px;background:#090909}audio{display:none}
    `;
    this.canvas=document.createElement("canvas");
    this.canvas.width=ASPECTS[this.config.aspect].W;
    this.canvas.height=ASPECTS[this.config.aspect].H;
    this.canvas.setAttribute("role","img");this.canvas.setAttribute("aria-label","Video beat preview");
    // Preview con sonido: el audio NO va muteado por defecto. El volumen lo
    // controla el monitor del grafo Web Audio (checkbox "Monitor de audio").
    this.audio=document.createElement("audio");this.audio.preload="auto";this.audio.playsInline=true;this.audio.crossOrigin="anonymous";this.audio.muted=false;
    this.shadowRoot.append(st,this.canvas,this.audio);
    this.ctx=this.canvas.getContext("2d");
    this._noise=[makeNoiseTile(),makeNoiseTile(),makeNoiseTile()];
    this._noisePatterns=this._noise.map(t=>this.ctx.createPattern(t,"repeat"));
    await Promise.all([loadFont(BRAND_FONT,"./fonts/VertigoFLF-Bold.woff2").catch(()=>{})]);
    await document.fonts.ready.catch(()=>{});
    this._rebuildLayout(); this._drawPoster(); this._resolveReady();
    this._bindPad();
    this._syncPauseCursor();
    // Recursos opcionales en background: nunca bloquean la disponibilidad del beat.
    // Fallback al archivo estático si el proxy falla o tarda demasiado
    this._loadImage("/api/mercadopago-logo",5000)
      .then(l=>l||this._loadImage("/ig-beat-video/mp.webp",5000))
      .then(l=>{this._mpLogo=l;if(this.ready)this._drawPoster();}).catch(()=>{});
  }

  _drawPoster(){if(!this.ctx||!this.layout)return;const cfgDur=Number(this.config.duration)||0;const posterDur=cfgDur>0?cfgDur:(this._clipDuration||25);if(this._pausedT!=null){const t=this._pausedT;const dur=posterDur;this.draw(t,{progress:dur?t/dur:0,audioTime:t,duration:dur,amp:this._amp,preview:true,paused:true});}else{this.draw(Math.min(1.5,posterDur),{progress:0,audioTime:0,duration:posterDur,amp:0,preview:true});}}
  disconnectedCallback(){this.stop();}

  setConfig(p={}){
    const pa=this.config.aspect;
    this.config={...this.config,...p};
    if(this._monitor) this._monitor.gain.value=this.config.monitor?1:0;
    if(!this._built||!this.layout) return this.config;
    if(this.config.aspect!==pa) this._rebuildLayout();
    this._drawPoster();
    return this.config;
  }
  getConfig(){return{...this.config};}

  async setBeat(beat){
    this.beat=beat;this.ready=false;this.cover=null;this._dominantColor=null;this._audioUrl=beat.audioUrl??null;this._waveformData=null;
    await this._readyPromise;
    if(this._built)this._pairAudio();
    // Portada con timeout: nunca bloquea la carga del beat
    if(beat.coverUrl){
      this.cover=await this._loadImage(beat.coverUrl,8000);
      // Reintento único: si el proxy falló una vez (403/502 transitorio del
      // upstream), el segundo intento resuelve porque queda cacheado server-side.
      if(!this.cover&&this.beat?.slug===beat.slug){
        await new Promise(r=>setTimeout(r,600));
        if(this.beat?.slug===beat.slug)this.cover=await this._loadImage(beat.coverUrl,10000);
      }
      if(this.cover){
        try{this._dominantColor=await this._extractDominantColor(this.cover);}catch{}
        this._prepareBackground();
      }
    }
    // El beat ya está usable: publicamos el póster y soltamos el estado.
    this.ready=true;this._drawPoster();
    // Waveform en background (no bloquea). Si termina, re-renderiza el póster.
    this._waveformReady=this._prepareWaveform().then(()=>{if(this.beat?.slug===beat.slug)this._drawPoster();}).catch(()=>{});
    return this;
  }

  _loadImage(url,timeout=8000){
    const tryLoad=(crossOrigin)=>new Promise(r=>{
      let done=false;const fin=v=>{if(done)return;done=true;r(v);};
      const tm=setTimeout(()=>fin(null),timeout);
      const i=new Image();
      if(crossOrigin) i.crossOrigin=crossOrigin;
      i.decoding="async";
      i.referrerPolicy="no-referrer";
      i.onload=()=>{clearTimeout(tm);fin(i);};
      i.onerror=()=>{clearTimeout(tm);fin(null);};
      // cache-bust no; keep URL stable
      i.src=url;
    });
    return tryLoad("anonymous").then(img=>{
      if(img) return img;
      // Reintento sin CORS (permite mostrar la portada aunque el export quede tainted)
      return tryLoad(null);
    });
  }

  // Extrae el color dominante de la imagen (promedio de píxeles en canvas reducido)
  async _extractDominantColor(img){
    const canvas=document.createElement("canvas");
    const size=64;
    canvas.width=size;
    canvas.height=size;
    const ctx=canvas.getContext("2d");
    ctx.drawImage(img,0,0,size,size);
    const data=ctx.getImageData(0,0,size,size).data;
    let r=0,g=0,b=0,count=0;
    for(let i=0;i<data.length;i+=4){
      const a=data[i+3];
      if(a>128){
        r+=data[i];
        g+=data[i+1];
        b+=data[i+2];
        count++;
      }
    }
    if(count===0)return "#ec4899"; // fallback rosa El Búnker
    const avgR=Math.round(r/count);
    const avgG=Math.round(g/count);
    const avgB=Math.round(b/count);
    return `rgb(${avgR},${avgG},${avgB})`;
  }

  async _prepareWaveform(){
    if(!this._audioUrl)return;
    try{
      const dec=await this._decodeAudio(), tot=dec.duration;
      const off=clamp(Number(this.config.offset)||0,0,Math.max(0,tot-0.3));
      const cfgDur = Number(this.config.duration) || 0;
      const req = cfgDur > 0 ? cfgDur : (tot - off);
      const dur = Math.min(req, tot - off);
      const seg=this._sliceBuffer(dec,off,dur), fps=30, frames=Math.max(1,Math.round(seg.duration*fps));
      const rate=seg.sampleRate, spf=rate/fps;
      const ch=[];for(let c=0;c<seg.numberOfChannels;c++)ch.push(seg.getChannelData(c));
      const peaks=new Float32Array(frames);
      for(let fr=0;fr<frames;fr++){
        const from=Math.floor(fr*spf), to=Math.min(seg.length,Math.floor((fr+1)*spf));
        let sum=0,ct=0;for(let i=from;i<to;i++)for(const c of ch){const v=c[i];sum+=v*v;ct++;}
        peaks[fr]=ct?Math.sqrt(sum/ct):0;
      }
      let mx=0;for(const p of peaks)if(p>mx)mx=p;
      if(mx>0)for(let i=0;i<frames;i++)peaks[i]/=mx;
      this._waveformData={peaks,duration:seg.duration,fps};
    }catch(e){console.warn("waveform failed",e);this._waveformData=null;}
  }

  _rebuildLayout(){this.layout=ASPECTS[this.config.aspect]??ASPECTS["9:16"];this.canvas.width=this.layout.W;this.canvas.height=this.layout.H;this._bg=document.createElement("canvas");this._glow=document.createElement("canvas");this._prepareBackground();}

  _prepareBackground(){
    if(!this.layout||!this._bg||!this._glow)return;
    const {W,H}=this.layout, bw=360, bh=Math.round(bw*H/W);
    this._bg.width=bw;this._bg.height=bh;const bg=this._bg.getContext("2d");
    bg.clearRect(0,0,bw,bh);
    if(this.cover){
      const sc=Math.max(bw/this.cover.width,bh/this.cover.height)*1.18, w=this.cover.width*sc, h=this.cover.height*sc;
      // Usar color dominante para el fondo
      if(this._dominantColor){
        const match = this._dominantColor.match(/rgb\((\d+),(\d+),(\d+)\)/);
        const dr = match ? parseInt(match[1]) : 236;
        const dg = match ? parseInt(match[2]) : 72;
        const db = match ? parseInt(match[3]) : 153;
        const grad = bg.createRadialGradient(bw/2, bh/2, 0, bw/2, bh/2, Math.max(bw,bh)*0.8);
        grad.addColorStop(0, `rgba(${dr},${dg},${db},0.4)`);
        grad.addColorStop(0.5, `rgba(${dr},${dg},${db},0.15)`);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        bg.filter = "blur(16px)";
        bg.drawImage(this.cover,(bw-w)/2,(bh-h)/2,w,h);
        bg.filter = "none";
        bg.globalAlpha = 0.6;
        bg.fillStyle = grad;
        bg.fillRect(0,0,bw,bh);
        bg.globalAlpha = 1;
      } else {
        bg.filter="blur(16px) grayscale(1) brightness(0.6)";bg.drawImage(this.cover,(bw-w)/2,(bh-h)/2,w,h);bg.filter="none";
      }
    }else{const g=bg.createLinearGradient(0,0,bw,bh);g.addColorStop(0,"#111114");g.addColorStop(1,BLACK);bg.fillStyle=g;bg.fillRect(0,0,bw,bh);}
    const sh=bg.createLinearGradient(0,0,0,bh);sh.addColorStop(0,"rgba(0,0,0,0.35)");sh.addColorStop(0.42,"rgba(0,0,0,0.42)");sh.addColorStop(0.72,"rgba(9,9,9,0.86)");sh.addColorStop(1,"#090909");bg.fillStyle=sh;bg.fillRect(0,0,bw,bh);
    const tn=bg.createLinearGradient(0,bh*0.55,bw,bh);tn.addColorStop(0,"rgba(9,9,9,0)");tn.addColorStop(1,"rgba(20,20,20,0.65)");bg.fillStyle=tn;bg.fillRect(0,0,bw,bh);

    this._glow.width=512;this._glow.height=512;const gl=this._glow.getContext("2d");
    if(this.cover && this._dominantColor){
      const match = this._dominantColor.match(/rgb\((\d+),(\d+),(\d+)\)/);
      const dr = match ? parseInt(match[1]) : 236;
      const dg = match ? parseInt(match[2]) : 72;
      const db = match ? parseInt(match[3]) : 153;
      const sc=Math.max(512/this.cover.width,512/this.cover.height)*1.05, w=this.cover.width*sc, h=this.cover.height*sc;
      const grad = gl.createRadialGradient(256, 256, 0, 256, 256, 256);
      grad.addColorStop(0, `rgba(${dr},${dg},${db},0.5)`);
      grad.addColorStop(0.5, `rgba(${dr},${dg},${db},0.2)`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      gl.filter = "blur(34px)";
      gl.drawImage(this.cover,(512-w)/2,(512-h)/2,w,h);
      gl.filter = "none";
      gl.globalAlpha = 0.5;
      gl.fillStyle = grad;
      gl.fillRect(0,0,512,512);
      gl.globalAlpha = 1;
    } else if(this.cover){
      const sc=Math.max(512/this.cover.width,512/this.cover.height)*1.05, w=this.cover.width*sc, h=this.cover.height*sc;
      gl.filter="blur(34px) grayscale(1)";gl.drawImage(this.cover,(512-w)/2,(512-h)/2,w,h);gl.filter="none";
    }
  }

  _pairAudio(){if(!this._audioUrl)return;if(this.audio.src!==new URL(this._audioUrl,location.href).href){this.audio.src=this._audioUrl;this.audio.load();}}

  async _ensureAudioReady(){this._pairAudio();if(!this.audio.src)throw new Error("Sin preview de audio.");if(this.audio.readyState>=2&&Number.isFinite(this.audio.duration))return;await new Promise((res,rej)=>{const tm=setTimeout(()=>{cl();rej(new Error("Audio timeout"));},45000);const cl=()=>{clearTimeout(tm);this.audio.removeEventListener("loadeddata",rd);this.audio.removeEventListener("error",er);};const rd=()=>{cl();res();};const er=()=>{cl();rej(new Error("Audio load failed"));};this.audio.addEventListener("loadeddata",rd,{once:true});this.audio.addEventListener("error",er,{once:true});this.audio.load();});}

  _ensureGraph(){
    if(this._mediaNode)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error("No Web Audio");
    this._actx=new AC();this._mediaNode=this._actx.createMediaElementSource(this.audio);
    this._analyser=this._actx.createAnalyser();this._analyser.fftSize=2048;
    this._fade=this._actx.createGain();this._fade.gain.value=1;
    this._monitor=this._actx.createGain();this._monitor.gain.value=0;
    this._mediaNode.connect(this._analyser);this._analyser.connect(this._fade);this._fade.connect(this._monitor);this._monitor.connect(this._actx.destination);
    this._dest=this._actx.createMediaStreamDestination();this._fade.connect(this._dest);
    this._frequencyData=new Uint8Array(this._analyser.frequencyBinCount);this._timeData=new Uint8Array(this._analyser.fftSize);
  }

  async _decodeAudio(){if(!this._audioUrl)throw new Error("Sin preview.");if(this._decodedAudio&&this._decodedUrl===this._audioUrl)return this._decodedAudio;const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),30000);let r;try{r=await fetch(this._audioUrl,{signal:ac.signal});}finally{clearTimeout(tm);}if(!r.ok)throw new Error("Audio fetch failed");const ab=await r.arrayBuffer();const AC=window.AudioContext||window.webkitAudioContext;if(!this._decodeContext)this._decodeContext=new AC();const dec=await new Promise((res,rej)=>{const rr=this._decodeContext.decodeAudioData(ab,res,rej);if(rr?.then)rr.then(res,rej);});this._decodedAudio=dec;this._decodedUrl=this._audioUrl;return dec;}

  _sliceBuffer(buf,off,dur){const sr=buf.sampleRate,len=Math.max(1,Math.round(dur*sr)),ch=Math.min(2,buf.numberOfChannels);const AC=window.AudioContext||window.webkitAudioContext;if(!this._decodeContext)this._decodeContext=new AC();const tgt=this._decodeContext.createBuffer(ch,len,sr);const st=Math.round(off*sr);for(let c=0;c<ch;c++){const src=buf.getChannelData(Math.min(c,buf.numberOfChannels-1)),dst=tgt.getChannelData(c);for(let i=0;i<len;i++){const p=st+i;dst[i]=(p>=0&&p<src.length)?src[p]:0;}}return tgt;}

  async prepareClip(fps=30){await this._readyPromise;const dec=await this._decodeAudio(),tot=dec.duration;const off=clamp(Number(this.config.offset)||0,0,Math.max(0,tot-0.3));const cfgDur = Number(this.config.duration) || 0; const req = cfgDur > 0 ? cfgDur : (tot - off); const fr = Math.max(1, Math.round(Math.min(req, tot - off) * fps)); const dur = fr / fps; const seg=this._sliceBuffer(dec,off,dur);const rate=seg.sampleRate,spf=rate/fps;const ch=[];for(let c=0;c<seg.numberOfChannels;c++)ch.push(seg.getChannelData(c));const amps=new Float32Array(fr);for(let f=0;f<fr;f++){const from=Math.floor(f*spf),to=Math.min(seg.length,Math.floor((f+1)*spf));let sum=0,ct=0;for(let i=from;i<to;i++)for(const c of ch){const v=c[i];sum+=v*v;ct++;}amps[f]=ct?clamp(Math.sqrt(sum/ct)*3.2,0,1):0;}
  return{decoded:dec,segment:seg,frames:fr,duration:dur,fps,offset:off,amps};}

  async encodeH264({fps,frames,duration,amps,onProgress, avcFormat="annexb"}){
    if(!window.VideoEncoder)throw new Error("No WebCodecs");let cfg=null;
    for(const acc of["prefer-hardware","no-preference"]){
      for(const cdc of H264_CODECS){
        try{
          const sup=await VideoEncoder.isConfigSupported({codec:cdc,width:this.canvas.width,height:this.canvas.height,bitrate:9e6,framerate:fps,hardwareAcceleration:acc,avc:{format:avcFormat}});
          if(sup.supported){
            cfg={...sup.config,avc:{format:avcFormat},latencyMode:"quality"};
            break;
          }
        }catch{}
      }
      if(cfg)break;
    }
    if(!cfg)throw new Error(`No H.264 encoder supporting avc.format="${avcFormat}"`);
    const chunks=[];let fail=null;let decoderConfig=null;
    const enc=new VideoEncoder({
      output:(ck, meta)=>{
        const d=new Uint8Array(ck.byteLength);ck.copyTo(d);
        chunks.push({data:d,timestamp:ck.timestamp,duration:ck.duration,type:ck.type});
        if(meta?.decoderConfig && !decoderConfig) decoderConfig = meta.decoderConfig;
      },
      error:e=>fail=e
    });
    enc.configure(cfg);const fd=1e6/fps;
    for(let i=0;i<frames;i++){if(fail)throw fail;const t=i/fps;this.draw(t,{progress:t/duration,audioTime:t,duration,amp:amps[i]});const frm=new VideoFrame(this.canvas,{timestamp:Math.round(i*fd),duration:Math.round(fd)});enc.encode(frm,{keyFrame:i===0||i%(fps*2)===0});frm.close();if(enc.encodeQueueSize>8)await new Promise(r=>setTimeout(r,0));if(i%4===0){onProgress?.({frame:i+1,frames});await new Promise(r=>setTimeout(r,0));}}
    await enc.flush();enc.close();if(fail)throw fail;return {chunks, avcFormat, decoderConfig};}

  // Descarga MP4 usando servidor para muxeo correcto de audio AAC + video H.264
  // Fallback a client-side (solo video) si el servidor no está disponible
  async downloadMP4({onProgress, useServer=true}={}){
    if(!window.VideoEncoder||!window.VideoFrame)throw new Error("No WebCodecs");
    const cl=await this.prepareClip(30);
    onProgress?.({phase:"encode",frame:0,frames:cl.frames});
    
    // Usar servidor para muxeo completo (video + audio AAC) - más fiable
    if(useServer){
      try{
        onProgress?.({phase:"server", progress:0});
        const result = await this.renderOffline({onProgress});
        this._drawPoster();
        // Descargar el MP4 generado por el servidor
        if(result?.url){
          onProgress?.({phase:"download", progress:0});
          const response = await fetch(result.url);
          const blob = await response.blob();
          const filename = `beat-${this.beat?.slug||"beat"}-${new Date().toISOString().slice(0,10).replace(/-/g,"")}.mp4`;
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = filename; a.style.display = "none";
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          URL.revokeObjectURL(url);
          onProgress?.({phase:"done", progress:1});
          return blob;
        }
      }catch(e){
        console.warn("Server render failed, falling back to client-side (video only):", e);
        onProgress?.({phase:"fallback", progress:0});
      }
    }
    
    // Fallback: client-side con mp4-muxer (video + audio AAC vía AudioEncoder si está disponible)
    const enc = await this.encodeH264({fps:cl.fps,frames:cl.frames,duration:cl.duration,amps:cl.amps,onProgress, avcFormat:"avc"});
    onProgress?.({phase:"audio",frame:cl.frames,frames:cl.frames});
    this._drawPoster();
    onProgress?.({phase:"mux",progress:0});
    await this._downloadMP4ClientSide(enc, cl, onProgress);
  }

  /** Codifica PCM a AAC (mp4a.40.2) con AudioEncoder. Devuelve null si no hay soporte. */
  async _encodeAAC(segment, onProgress){
    if(!window.AudioEncoder) return null;
    const channels = Math.min(2, segment.numberOfChannels);
    const sampleRate = segment.sampleRate;
    let cfg = null;
    for(const codec of ["mp4a.40.2","mp4a.40.5"]){
      try{
        const sup = await AudioEncoder.isConfigSupported({codec, sampleRate, numberOfChannels:channels, bitrate:192000});
        if(sup.supported){ cfg = sup.config; break; }
      }catch{}
    }
    if(!cfg) return null;
    const chunks = [];
    let fail = null;
    const enc = new AudioEncoder({
      output:(ck)=>{ const d=new Uint8Array(ck.byteLength); ck.copyTo(d); chunks.push({data:d,timestamp:ck.timestamp,duration:ck.duration}); },
      error:(e)=>{ fail = e; }
    });
    enc.configure(cfg);
    // PCM float32 intercalado -> AudioData 'f32'
    const inter = new Float32Array(segment.length * channels);
    for(let c=0;c<channels;c++){
      const src = segment.getChannelData(Math.min(c, segment.numberOfChannels-1));
      for(let i=0;i<segment.length;i++) inter[i*channels+c] = src[i];
    }
    const frameSize = 16384; // samples por chunk de audio
    for(let pos=0; pos<segment.length; pos+=frameSize){
      if(fail) throw fail;
      const len = Math.min(frameSize, segment.length - pos);
      const ad = new AudioData({
        format:"f32", sampleRate, numberOfFrames:len, numberOfChannels:channels,
        timestamp: Math.round((pos / sampleRate) * 1e6),
        data: inter.subarray(pos*channels, (pos+len)*channels),
      });
      enc.encode(ad); ad.close();
      if(enc.encodeQueueSize > 8) await new Promise(r=>setTimeout(r,0));
    }
    onProgress?.({phase:"audio-encode",frame:0,frames:1});
    await enc.flush(); enc.close();
    if(fail) throw fail;
    if(!chunks.length) return null;
    return {chunks, sampleRate, channels};
  }

  async _downloadMP4ClientSide(enc, cl, onProgress){
    const {chunks, avcFormat, decoderConfig} = enc;
    // Cargar mp4-muxer local con cache busting
    let ArrayBufferTarget, Muxer;
    try{
      const mod=await import("/lib/mp4-muxer.esm.js?v=" + Date.now());
      ArrayBufferTarget=mod.ArrayBufferTarget;
      Muxer=mod.Muxer;
    }catch(e){
      console.warn("Error cargando mp4-muxer local:", e);
      throw new Error("No se pudo cargar mp4-muxer local");
    }

    // Separar chunks de configuración (SPS/PPS) de chunks de video
    const configChunks = chunks.filter(c => c.type === "config");
    const videoChunks = chunks.filter(c => c.type === "key" || c.type === "delta");
    if(!videoChunks.length) throw new Error("El encoder no produjo frames de video.");

    // Audio AAC client-side si el browser lo soporta (Chrome/Safari sí)
    let aac = null;
    try{
      aac = await this._encodeAAC(cl.segment, onProgress);
    }catch(e){
      console.warn("AudioEncoder AAC no disponible, exportando sin audio:", e);
    }

    // Descripción avcC (SPS/PPS). IMPORTANTE: Chrome/Edge NO emiten chunks tipo "config"
    // (verificado empíricamente: 0 chunks "config"); el AVCDecoderConfigurationRecord
    // llega SOLO vía meta.decoderConfig.description en el primer chunk de video.
    // mp4-muxer sin description escribe un avcC vacío → el reproductor no puede inicializar
    // el decoder → video en blanco (con audio, que mp4-muxer genera solo). Por eso el
    // fallback a decoderConfig.description: si no hay description, mejor fallar explícito
    // que entregar un MP4 con pista de video irrecuperable.
    let configData = configChunks.length
      ? configChunks[0].data
      : (decoderConfig?.description ?? null);
    if(configData && avcFormat === "annexb") configData = annexBToAvcc(configData);
    if(!configData) throw new Error("El encoder no proveyó SPS/PPS (decoderConfig.description); el MP4 exportado tendría video irrecuperable.");
    const firstMeta = {decoderConfig: {...(decoderConfig || {codec:"avc1.42001E"}), description: configData}};

    const target=new ArrayBufferTarget();
    const muxOptions = {
      target, fastStart:"in-memory",
      video:{codec:"avc", width:this.canvas.width, height:this.canvas.height, fps:cl.fps || 30},
    };
    if(aac) muxOptions.audio = {codec:"aac", sampleRate:aac.sampleRate, numberOfChannels:aac.channels};
    const muxer = new Muxer(muxOptions);

    // Chunks de video: mp4-muxer espera timestamps en MICROSEGUNDOS (los divide por 1e6 internamente).
    // NO convertir a ms: VideoFrame.timestamp y EncodedVideoChunk.timestamp ya están en μs.
    let meta = firstMeta;
    for(const chunk of videoChunks){
      let data = chunk.data;
      if(avcFormat === "annexb") data = annexBToAvcc(data);
      muxer.addVideoChunkRaw(data, chunk.type, chunk.timestamp, chunk.duration ?? 0, meta);
      meta = undefined; // la config solo va en el primer chunk
    }

    // Chunks de audio AAC (mismas unidades: μs)
    if(aac){
      for(const chunk of aac.chunks){
        muxer.addAudioChunkRaw(chunk.data, "key", chunk.timestamp, chunk.duration ?? 0);
      }
    }else{
      console.warn("Client-side export: video-only MP4 (sin AudioEncoder).");
    }

    await muxer.finalize();

    // Obtener el buffer del target (ArrayBufferTarget)
    const arrayBuffer = target.buffer;
    const mp4Blob = new Blob([arrayBuffer], { type: "video/mp4" });

    // Descargar
    const filename=`beat-${this.beat?.slug||"beat"}-${new Date().toISOString().slice(0,10).replace(/-/g,"")}.mp4`;
    const url=URL.createObjectURL(mp4Blob);
    const a=document.createElement("a");
    a.href=url;a.download=filename;a.style.display="none";
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return mp4Blob;
  }

  async renderOffline({onProgress}={}){
    if(!window.VideoEncoder||!window.VideoFrame)throw new Error("No WebCodecs");
    const cl=await this.prepareClip(30);
    onProgress?.({phase:"encode",frame:0,frames:cl.frames});
    const {chunks} = await this.encodeH264({fps:cl.fps,frames:cl.frames,duration:cl.duration,amps:cl.amps,onProgress, avcFormat:"annexb"});
    onProgress?.({phase:"audio",frame:cl.frames,frames:cl.frames});
    const wav=encodeWavBlob(cl.segment,cl.duration);
    this._drawPoster();
    
    // Concatenar TODOS los chunks (config + key + delta) en orden.
    // Los chunks "config" contienen SPS/PPS en formato Annex B y son necesarios para ffmpeg.
    const videoBytes = chunks.reduce((acc, chunk) => acc + chunk.data.byteLength, 0);
    const vid = new Uint8Array(videoBytes);
    let offset = 0;
    for (const chunk of chunks) {
      vid.set(chunk.data, offset);
      offset += chunk.data.byteLength;
    }
    if (vid.byteLength === 0) throw new Error("El encoder no produjo frames de video.");
    
    const hdr=JSON.stringify({slug:this.beat?.slug??"beat",fps:cl.fps,duration:cl.duration,video:vid.byteLength,audio:wav.size});
    const body=new Blob([`${hdr}\n`,vid,wav]);
    const r=await fetch(`/api/render-offline?slug=${encodeURIComponent(this.beat?.slug??"beat")}`,{method:"POST",headers:{"content-type":"application/octet-stream"},body});
    const pl=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(pl.error??"Render failed");
    return pl;
  }

  async start({record=false,onProgress,onDone}={}){
    if(this.playing)this.stop();
    this._pausedT=null;
    // Espera el waveform como máximo 6s; si no está listo, arranca igual (barras sintéticas).
    if(this._waveformReady)await Promise.race([this._waveformReady,new Promise(r=>setTimeout(r,6000))]);
    await this._ensureAudioReady();this._ensureGraph();if(this._actx.state==="suspended")await this._actx.resume();this._monitor.gain.value=this.config.monitor?1:0;
    const tot=Math.max(0,Number(this.audio.duration)||0),off=clamp(Number(this.config.offset)||0,0,Math.max(0,tot-0.3)),cfgDur=Number(this.config.duration)||0,dur=cfgDur>0?Math.min(cfgDur,tot>0?tot-off:25):(tot>0?tot-off:25);
    let rec=null,str=null,fin=false,rs=false;this._chunks=[];
    if(record){const cs=this.canvas.captureStream(30);str=new MediaStream([...cs.getVideoTracks(),...this._dest.stream.getAudioTracks()]);const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(t=>window.MediaRecorder?.isTypeSupported?.(t));if(!mime)throw new Error("No MediaRecorder");rec=new MediaRecorder(str,{mimeType:mime,videoBitsPerSecond:12e6,audioBitsPerSecond:192e3});rec.ondataavailable=e=>{if(e.data.size)this._chunks.push(e.data);};rec.start(250);this.recording=true;}
    this.audio.playbackRate=1;this.playing=true;this._startedAt=performance.now();this._clipOffset=off;this._clipDuration=dur;this.audio.currentTime=off;await this.audio.play().catch(()=>{});
    await new Promise(resolve=>{
      const finish=()=>{if(fin)return;fin=true;this.playing=false;cancelAnimationFrame(this._raf);this.audio.pause();if(str)str.getTracks().forEach(t=>t.stop());if(this._actx){const at=this._actx.currentTime;this._fade.gain.cancelScheduledValues(at);this._fade.gain.setValueAtTime(1,at);}this.recording=false;this._amp=0;this.draw(this._clipDuration,{progress:1,audioTime:this._clipDuration,duration:this._clipDuration,preview:false});resolve();};
      this._stopLoop=()=>{if(fin)return;if(rec&&rec.state!=="inactive"){if(rs)return;rs=true;rec.onstop=()=>{const bl=new Blob(this._chunks,{type:rec.mimeType});this._chunks=[];finish();this._drawPoster();onDone?.({blob:bl,mime:rec.mimeType,duration});};rec.stop();return;}finish();this._drawPoster();onDone?.(null);};
      const tick=()=>{const at=clamp(this.audio.currentTime-this._clipOffset,0,this._clipDuration),t=at,amp=this._amplitude(),pr=clamp(t/this._clipDuration,0,1);this.draw(t,{progress:pr,audioTime:t,duration:this._clipDuration,amp,preview:!record});onProgress?.({t,duration:this._clipDuration,progress:pr});if(t>=this._clipDuration-0.03||this.audio.ended||!this.playing){this._stopLoop?.();return;}this._raf=requestAnimationFrame(tick);};this._raf=requestAnimationFrame(tick);
    });
  }

  stop(){if(!this.playing){this.audio.pause();return;}this.playing=false;cancelAnimationFrame(this._raf);this.audio.pause();this._pausedT=clamp((this.audio.currentTime||0)-(this._clipOffset||0),0,this._clipDuration||0);this._drawPoster();this._stopLoop?.();}

  async record(o={}){let r=null;await this.start({...o,record:true,onDone:p=>{r=p;o.onDone?.(p);}});if(!r)throw new Error("Record empty");return r;}

  async exportPNG({aspect}={}){const o=this.config.aspect,t=aspect&&ASPECTS[aspect]?aspect:o;if(t!==o){this.config.aspect=t;this._rebuildLayout();} 
    // Asegurar que la portada/recursos estén listos antes de capturar el frame
    if(this._waveformReady) await this._waveformReady.catch(()=>{});
    if(!this.cover && this.beat?.coverUrl){
      this.cover = await this._loadImage(this.beat.coverUrl, 10000);
      if(this.cover){
        try{this._dominantColor=await this._extractDominantColor(this.cover);}catch{}
        this._buildBackground();
      }
    }
    this._drawPoster();
    // Un frame extra por si la imagen se decodificó tarde
    await new Promise(r=>requestAnimationFrame(()=>r()));
    this._drawPoster();
    try{
      const b=await new Promise(r=>this.canvas.toBlob(r,"image/png"));
      if(!b)throw new Error("PNG failed (canvas tainted o vacío)");
      return{blob:b,aspect:t,width:this.canvas.width,height:this.canvas.height};
    }finally{
      if(t!==o){this.config.aspect=o;this._rebuildLayout();this._drawPoster();}
    }
  }

  press(id){
    if(this.recording)return;
    const btn=this._padButtons().find(b=>b.id===id);
    // Allow keyboard shortcuts for info/like/comments/share even if visualOnly
    const isKeyboardOnlyAction = ["info","like","comments","share"].includes(id);
    if(btn?.visualOnly && !isKeyboardOnlyAction)return;
    this._hit={id,at:performance.now()};
    // UI actions (info, like, comments, share) work even when not playing
    const isUIAction = ["info","like","comments","share"].includes(id);
    if(!this.playing && !isUIAction){this.dispatchEvent(new CustomEvent("bunker-start",{bubbles:true,composed:true}));return;}
    const a=this.audio;
    if(id==="play"){
      if(a.paused){
        a.play();
        this.playing=true;
      }else{
        a.pause();
        this.playing=false;
      }
    }
    else if(id==="fast"){const v=2;a.preservesPitch=false;a.playbackRate=a.playbackRate===v?1:v;this._drawPoster();}
    else if(id==="info")this._toggleInfo();
    else if(id==="like")this._toggleLike();
    else if(id==="comments")this._toggleComments();
    else if(id==="share")this._triggerShare();
  }

  // Hit test methods for new controls
  _hitTestPlay(x,y){const L=this.layout;const p=this._padButtons().find(b=>b.id==="play");const cx=p?p.x:(L.playCenterX??L.W/2);const cy=p?p.y:(L.playCenterY??L.padCenterY);const r=(L.playRadius??L.padButtonSize/2)+8;return Math.hypot(x-cx,y-cy)<=r;}
  _hitTestSpeed(x,y){const L=this.layout;const cx=L.speedX??L.padRightX;const cy=L.speedY??L.padCenterY;const r=(L.speedRadius??36)+8;return Math.hypot(x-cx,y-cy)<=r;}
  _hitTestInfo(x,y){const L=this.layout;const cx=L.W-80;const cy=80;const r=24;return Math.hypot(x-cx,y-cy)<=24;}
  _hitTestLike(x,y){const L=this.layout;const cx=L.safe.right-48;const cy=160;const r=28;return Math.hypot(x-cx,y-cy)<=28;}
  _hitTestComment(x,y){const L=this.layout;const cx=L.safe.right-48;const cy=220;const r=28;return Math.hypot(x-cx,y-cy)<=28;}
  _hitTestShare(x,y){const L=this.layout;const cx=L.safe.right-48;const cy=280;const r=28;return Math.hypot(x-cx,y-cy)<=28;}

  // Hit test for modal/drawer close buttons
  _hitTestInfoClose(x,y){const W=this.layout.W;return x>=W-80 && x<=W-40 && y>=110 && y<=150;}
  _hitTestCommentsClose(x,y){const W=this.layout.W;return x>=W-50 && x<=W-20 && y>=20 && y<=60;}
  _hitTestCopyBtn(x,y){const W=this.layout.W,H=this.layout.H;const cx=W/2-140,cy=H-60;return x>=cx && x<=cx+280 && y>=cy && y<=cy+40;}

  _toggleInfo(){this._infoOpen=!this._infoOpen;this._hit={id:"info",at:performance.now()};}
  _toggleLike(){this._liked=!this._liked;this._likeAnim=0;this._hit={id:"like",at:performance.now()};}
  _toggleComments(){this._commentsOpen=!this._commentsOpen;this._hit={id:"comments",at:performance.now()};}
  _triggerShare(){navigator.share?.({title:this.beat?.title,text:`Escucha ${this.beat?.title} en El Búnker`,url:this.beat?.pageUrl}).catch(()=>{});this._hit={id:"share",at:performance.now()};}

  _bindPad(){
    this.canvas.style.touchAction="manipulation";
    const pt=e=>{const box=this.canvas.getBoundingClientRect(),k=this.canvas.width/box.width;return{x:(e.clientX-box.left)*k,y:(e.clientY-box.top)*k};};
    this.canvas.addEventListener("pointermove",e=>{
      const {x,y}=pt(e);
      // Arrastre del botón pausa (con o sin modo ajuste; requiere estar desbloqueado)
      if(this._pausePending){
        const p=this._pausePending, dx=x-p.sx, dy=y-p.sy;
        if(!p.moved && Math.hypot(dx,dy)<5) return;
        p.moved=true;
        this._dragPause=p;
        this._pausePending=null;
        this.canvas.style.cursor="grabbing";
        this.setPauseOffset(p.ox+dx,p.oy+dy,{save:false});
        return;
      }
      if(this._dragPause){
        const d=this._dragPause;
        this.setPauseOffset(d.ox+(x-d.sx),d.oy+(y-d.sy),{save:false});
        return;
      }
      if(this._pauseAdjust&&!this.isPauseLocked()){
        this.canvas.style.cursor=this._hitTestPlay(x,y)?"grab":"crosshair";
        return;
      }
      // Pista visual: el botón pausa se puede agarrar y arrastrar (si no está bloqueado)
      const overPause=!this.isPauseLocked()&&!this.recording&&this._hitTestPlay(x,y);
      if(overPause){this.canvas.style.cursor="grab";}
      else if(this.canvas.style.cursor==="grab"){this.canvas.style.cursor="";}
      if(!this._infoOpen)return;
      const hover=this._hitTestCopyBtn(x,y);
      if(hover!==this._copyBtnHover){this._copyBtnHover=hover;this._drawPoster();}
    });
    const endPauseDrag=()=>{
      if(this._pausePending){
        const p=this._pausePending;this._pausePending=null;
        this.canvas.style.cursor=this._pauseAdjust&&!this.isPauseLocked()?"crosshair":"";
        if(!p.moved)this.press("play");
        return;
      }
      if(!this._dragPause)return;
      this._dragPause=null;
      const o=this.getPauseOffset();
      this.setPauseOffset(o.dx,o.dy);
      this.canvas.style.cursor=(this._pauseAdjust&&!this.isPauseLocked())?"crosshair":"";
    };
    this.canvas.addEventListener("pointerup",endPauseDrag);
    this.canvas.addEventListener("pointercancel",endPauseDrag);
    this.canvas.addEventListener("pointerdown",e=>{
      if(!this.beat)return;
      const {x,y}=pt(e);
      // Modo ajuste: solo se arrastra el botón pausa (no dispara play ni otros controles)
      if(this._pauseAdjust&&!this.isPauseLocked()){
        if(this._hitTestPlay(x,y)){
          const off=this.getPauseOffset();
          this._dragPause={sx:x,sy:y,ox:off.dx,oy:off.dy};
          this.canvas.style.cursor="grabbing";
          try{this.canvas.setPointerCapture(e.pointerId);}catch{}
          e.preventDefault();
        }
        return;
      }
      // Check modal/drawer close buttons first
      if(this._infoOpen && this._hitTestInfoClose(x,y)){this._toggleInfo();return;}
      if(this._commentsOpen && this._hitTestCommentsClose(x,y)){this._toggleComments();return;}
      // Botón pausa: click = play/pausa; mantener y arrastrar = mover (si está desbloqueado)
      if(this._hitTestPlay(x,y)){
        if(!this.isPauseLocked()&&!this.recording){
          const off=this.getPauseOffset();
          this._pausePending={sx:x,sy:y,ox:off.dx,oy:off.dy,moved:false};
          try{this.canvas.setPointerCapture(e.pointerId);}catch{}
          e.preventDefault();
          return;
        }
        this.press("play");return;
      }
      if(this._hitTestSpeed(x,y)){this.press("fast");return;}
      if(this._hitTestLike(x,y)){this._toggleLike();return;}
      if(this._hitTestComment(x,y)){this._toggleComments();return;}
      if(this._hitTestShare(x,y)){this._triggerShare();return;}
      if(this._infoOpen && this._hitTestCopyBtn(x,y)){
        const descs=this._generateDescriptions();
        this._copyBtnIndex=(this._copyBtnIndex||0)+1;
        if(this._copyBtnIndex>=descs.length)this._copyBtnIndex=0;
        navigator.clipboard.writeText(descs[this._copyBtnIndex]).then(()=>{
          this._copyBtnState=true;this._drawPoster();
          setTimeout(()=>{this._copyBtnState=false;this._drawPoster();},1500);
        }).catch(()=>{this._copyBtnState=false;});
        return;
      }
      // Original pad buttons (visual only)
      const b=this._padButtons().find(b=>Math.hypot(x-b.x,y-b.y)<=b.r*1.15 && !b.visualOnly);
      if(b)this.press(b.id);
    });
    const keys={Space:"play",KeyX:"play",ArrowRight:"fast",KeyL:"like",KeyC:"comments",KeyS:"share"};
    window.addEventListener("keydown",e=>{
      const id=keys[e.code];
      if(!id||!this.beat||e.repeat||e.target.closest?.("input,select,textarea,button,a"))return;
      e.preventDefault();this.press(id);
    });
  }

  draw(t, st={}){
    if(!this.ctx||!this.layout)return;
    const {W,H}=this.layout,L=this.layout,ctx=this.ctx;
    const cfgDur = Number(this.config.duration) || 0;
    const dur = st.duration ?? (cfgDur > 0 ? cfgDur : (this._clipDuration || 25));
    const pr=clamp(st.progress??0,0,1),at=clamp(st.audioTime??0,0,dur),amp=clamp(st.amp??this._amp??0,0,1),pv=st.preview??false,fd=this.config.fadeOut&&t>dur-0.45?clamp((dur-t)/0.45,0,1):1;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);ctx.fillStyle=BLACK;ctx.fillRect(0,0,W,H);

    // Fondo atmosférico (estilo original: cover blur + vignette + gradientes)
    ctx.save();ctx.globalAlpha=fd;ctx.drawImage(this._bg,0,0,W,H);
    const vig=ctx.createRadialGradient(W/2,H*0.35,W*0.15,W/2,H*0.35,W*0.9);vig.addColorStop(0,"rgba(0,0,0,0)");vig.addColorStop(1,"rgba(0,0,0,0.7)");ctx.fillStyle=vig;ctx.fillRect(0,0,W,H);

    // Glow ambiental FULL SCREEN removido - solo usamos el halo coloreado alrededor de la portada

    if(this.config.grain)this._drawGrain(t);ctx.restore();

    if(!this.beat){ctx.save();ctx.globalAlpha=fd;ctx.fillStyle=LIGHT;ctx.font=`500 34px ${SANS}`;ctx.textAlign="center";ctx.fillText("Elegí un beat",W/2,H*0.55);ctx.restore();return;}

    // 1. PORTADA con pulso BPM (aparece primero)
    const cp=this._appear(t,0.08);const beatPer=60/(this.config.bpm||136),bp=(at%beatPer)/beatPer,zoom=1+0.025*clamp(t/Math.max(dur,0.1),0,1)*(1+0.02*Math.sin(bp*Math.PI*2));
    this._drawCover(t,cp,zoom,{amp,progress:pr,audioTime:at,duration:dur,fade:fd});

    if(Number.isFinite(cp.alpha)&&cp.alpha<=0){
      // Frame 0 / intro: igual dibujamos el botón de pausa (siempre visible).
      this._drawPad(t,fd,at);
      return;
    }

    // 2. INFO (título + meta)
    this._drawInfo(t,fd);

    // 3. WAVEFORM + PROGRESS + TIMES
    this._drawWaveformProgress(t,pr,at,dur,amp,fd);

    // 4. NEW CONTROLS: Mute, Play/Pause, Speed, Info, Right Action Bar
    this._drawNewControls(t,fd,at);

    // 5. BIO + MP
    this._drawBioAndMP(t,fd);

    // 5b. COLUMNA DERECHA DEL CANVAS (chip 2x + MANTENER)
    this._drawActionColumn(t,fd);

    // 6. PLAY/PAUSE — visible DURANTE TODO el video (fijo, sin fade/animación).
    // Encima de todo el contenido.
    this._drawPad(t,fd,at);

    // 7. MARCA "El Búnker" al pie del reel (como la marca de agua de IG)
    const lg=this._appear(t,0.85);ctx.save();ctx.globalAlpha=lg.alpha*fd;ctx.translate(0,lg.offset);ctx.fillStyle=WHITE;ctx.font=`700 ${L.logoSize}px ${BRAND_FONT}, ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";ctx.fillText(this.config.brand||"El Búnker",W/2,L.logoTop);ctx.restore();

    // Safe guides (preview only)
    if(pv&&this.config.showSafe&&this.guides)this._drawSafeArea();

    // Modals/Drawers (on top of everything)
    this._drawInfoModal(t,fd);
    this._drawCommentsDrawer(t,fd);
  }

  _appear(t,d,du=0.55){const p=clamp((t-d)/du,0,1),e=easeOutCubic(p);return{alpha:e,offset:(1-e)*26,progress:p};}

  _drawCover(t,app,zoom,st){
    const ctx=this.ctx,{W,H}=this.layout,L=this.layout;
    const is45 = this.config.aspect === "4:5";
    const sz=L.coverSize;
    const coverW = sz;
    const coverH = is45 ? Math.round(sz * 1.25) : sz; // 4:5 aspect ratio for profile
    const x=(W-coverW)/2, y=L.coverTop, fd=st.fade??1, sc=0.98+0.02*app.alpha;

    // Card background (estilo original: bg-bunker-dark #181818 + border bunker-mid #333333)
    const cardPad = 8;
    const cardX = x - cardPad;
    const cardY = y - cardPad;
    const cardW = coverW + cardPad * 2;
    const cardH = coverH + cardPad * 2;
    
    ctx.save();
    ctx.globalAlpha = app.alpha * fd;
    ctx.translate(0, app.offset);
    
    // Card background (bg-bunker-dark #181818)
    ctx.fillStyle = "#181818";
    roundRectPath(ctx, cardX, cardY, cardW, cardH, L.coverRadius + cardPad);
    ctx.fill();
    
    // Card border (border-bunker-mid #333333)
    ctx.strokeStyle = "#333333";
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, cardX, cardY, cardW, cardH, L.coverRadius + cardPad);
    ctx.stroke();
    
    ctx.restore();

    // Halo ambiental con color dominante de la portada (FULL SCREEN sin rotación para que no se corte)
    const cv=this.cover;
    if(cv && this._dominantColor){
      const cx=W/2, cy=H/2;
      const breathePhase = (t * 1000 / 6000) % 1;
      const breatheOpacity = 0.65 + 0.3 * Math.sin(breathePhase * Math.PI * 2);
      const breatheScale = 1.05 + 0.1 * Math.sin(breathePhase * Math.PI * 2);
      const gs = Math.max(W, H) * 1.3 * breatheScale; // cubre toda la pantalla
      // Parsear color dominante rgb(r,g,b)
      const match = this._dominantColor.match(/rgb\((\d+),(\d+),(\d+)\)/);
      const dr = match ? parseInt(match[1]) : 236;
      const dg = match ? parseInt(match[2]) : 72;
      const db = match ? parseInt(match[3]) : 153;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, gs/2);
      grad.addColorStop(0, `rgba(${dr},${dg},${db},${0.45 * breatheOpacity})`);
      grad.addColorStop(0.5, `rgba(${dr},${dg},${db},${0.20 * breatheOpacity})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.globalAlpha = 0.8 * fd;
      ctx.fillStyle = grad;
      ctx.fillRect(-gs/2 + cx, -gs/2 + cy, gs, gs);
      ctx.restore();
    } else if(cv) {
      // Fallback sin color dominante
      const cx=W/2, cy=H/2;
      const breathePhase = (t * 1000 / 6000) % 1;
      const breatheOpacity = 0.65 + 0.3 * Math.sin(breathePhase * Math.PI * 2);
      const breatheScale = 1.05 + 0.1 * Math.sin(breathePhase * Math.PI * 2);
      const gs = Math.max(W, H) * 1.2 * breatheScale;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, gs/2);
      grad.addColorStop(0, `rgba(255,255,255,${0.30 * (0.65 + 0.3 * Math.sin((t/6)*Math.PI*2))})`);
      grad.addColorStop(0.5, `rgba(255,255,255,${0.10 * (0.65 + 0.3 * Math.sin((t/6)*Math.PI*2))})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.globalAlpha = 0.6 * fd;
      ctx.fillStyle = grad;
      ctx.fillRect(-gs/2 + cx, -gs/2 + cy, gs, gs);
      ctx.restore();
    }

    ctx.save();ctx.globalAlpha=app.alpha*fd;ctx.translate(W/2,y+coverH/2);ctx.scale(sc*zoom,sc*zoom);ctx.translate(-W/2,-(y+coverH/2));ctx.translate(0,app.offset);

    // Cover image - crop to 4:5 (maintain aspect ratio, fill 4:5 rect)
    ctx.save();roundRectPath(ctx,x,y,coverW,coverH,L.coverRadius);ctx.clip();
    if(this.cover){
      const img=this.cover;
      const imgAR=img.width/img.height;
      let sx, sy, sWidth, sHeight;
      if(imgAR > 1){
        // Imagen más ancha que alta - recortar lados
        sHeight = img.height;
        sWidth = img.height;
        sx = (img.width - sWidth) / 2;
        sy = 0;
      } else {
        // Imagen más alta que ancha - recortar arriba/abajo
        sWidth = img.width;
        sHeight = img.width;
        sx = 0;
        sy = (img.height - sHeight) / 2;
      }
      const dsW = coverW * zoom;
      const dsH = coverH * zoom;
      const dx = x - (dsW - coverW) / 2;
      const dy = y - (dsH - coverH) / 2;
      ctx.drawImage(img, sx, sy, sWidth, sHeight, dx, dy, dsW, dsH);
    } else {
      ctx.fillStyle = "#141416";
      ctx.fillRect(x, y, coverW, coverH);
    }
    ctx.restore();

    // Overlay
    ctx.fillStyle="rgba(0,0,0,0.22)";ctx.fillRect(x,y,coverW,coverH);
    const og=ctx.createLinearGradient(0,y+coverH-140,0,y+coverH);og.addColorStop(0,"rgba(0,0,0,0)");og.addColorStop(1,"rgba(0,0,0,0.85)");ctx.fillStyle=og;ctx.fillRect(x,y+coverH-140,coverW,140);

    // Border (más visible)
    ctx.strokeStyle="rgba(255,255,255,0.08)";ctx.lineWidth=1.5;roundRectPath(ctx,x,y,coverW,coverH,L.coverRadius);ctx.stroke();

    ctx.restore();ctx.restore();
  }

  _drawInfo(t,fd){
    const ctx=this.ctx,{W}=this.layout,L=this.layout,b=this.beat;const inf=this._measureInfo(b);

    // TÍTULO (debajo del botón de pausa fijo, que ocupa 843-983).
    const titleY = L.titleTop ?? L.infoTop;
    const tt=this._appear(t,0.5);
    ctx.save();ctx.globalAlpha=tt.alpha*fd;ctx.translate(0,tt.offset);
    ctx.fillStyle=WHITE;ctx.font=`900 ${inf.title.size}px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";
    inf.title.lines.forEach((ln,i)=>ctx.fillText(ln,W/2,titleY+i*inf.lineHeight));
    ctx.restore();
    const titleBottom = titleY + inf.titleHeight;

    // META (género · BPM · key) DEBAJO del título.
    const metaY = (L.metaBelowTitleGap ?? 14) + titleBottom;
    const mp=this._appear(t,0.62);
    const genre=(b.genreName||b.genreSlug||"").toUpperCase();
    const parts=[genre||null,b.bpm?`${b.bpm} BPM`:null,b.musicalKey||null].filter(Boolean);
    let metaBottom = metaY;
    if(parts.length){
      ctx.save();ctx.globalAlpha=mp.alpha*fd;ctx.translate(0,mp.offset);
      ctx.fillStyle=LIGHT;ctx.font=`400 ${L.metaSize}px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";
      ctx.fillText(parts.join("  ·  "),W/2,metaY);
      ctx.restore();
      metaBottom = metaY + L.metaSize;
    }

    this._infoBottom = metaBottom;
    return metaBottom;
  }

  _measureInfo(b){const ctx=this.ctx,L=this.layout;const tx=this.config.title?.trim()||b.title||"Beat";const ti=fitTitle(ctx,tx,L.titleMaxWidth,L.titleMaxLines,L.titleSize,L.titleMin);const lh=Math.round(ti.size*1.06);return{title:ti,lineHeight:lh,titleHeight:ti.lines.length*lh};}

  _drawWaveformProgress(t,pr,at,dur,amp,fd){
    const ctx=this.ctx,{W}=this.layout,L=this.layout;const wv=this._waveformData;
    // Waveform con padding SIMÉTRICO (mismo margen izq/der) para que no quede desproporcionada.
    // El extremo derecho además se recorta antes de la columna de acciones de IG.
    const ml=L.waveMarginLeft??L.margin;
    const mr=L.waveMarginRight??L.margin;
    const sx=ml;
    const maxX=Math.min(W-mr,L.waveSafeRight??(W-mr));
    const wy=L.waveTop,wh=L.waveHeight,bs=L.waveBars,gp=L.waveGap;
    const bw=(maxX-sx-gp*(bs-1))/bs;
    const cy=wy+wh/2;

    if(wv&&wv.peaks.length){
      const pk=wv.peaks,tf=pk.length,pf=Math.round(pr*tf);
      for(let i=0;i<bs;i++){
        const fi=Math.min(tf-1,Math.round(i/bs*tf)),pkv=pk[fi]||0,h=Math.max(2,wh*(0.12+pkv*0.88)),bx=sx+i*(bw+gp),played=fi<pf;
        const gr=ctx.createLinearGradient(bx,cy-h/2,bx,cy+h/2);gr.addColorStop(0,played?ACCENT_GLOW:"rgba(255,255,255,0.25)");gr.addColorStop(1,played?ACCENT:"rgba(255,255,255,0.08)");
        ctx.fillStyle=gr;roundRectPath(ctx,bx,cy-h/2,bw,h,bw/2);ctx.fill();
      }
    }else{
      for(let i=0;i<bs;i++){const w=0.3+0.7*Math.abs(Math.sin(i*0.7+t*5.2)*Math.cos(i*0.23-t*2.1)),lv=0.15+amp*0.85*w,h=Math.max(2,wh*lv),bx=sx+i*(bw+gp),pl=(i/bs)<pr;const gr=ctx.createLinearGradient(bx,cy-h/2,bx,cy+h/2);gr.addColorStop(0,pl?ACCENT_GLOW:"rgba(255,255,255,0.2)");gr.addColorStop(1,pl?ACCENT:"rgba(255,255,255,0.05)");ctx.fillStyle=gr;roundRectPath(ctx,bx,cy-h/2,bw,h,bw/2);ctx.fill();}
    }

    // Progress bar (misma anchura que waveform)
    const py=L.progressTop;
    const px=sx;
    const pw=maxX-px; // misma anchura reducida que el waveform
    ctx.fillStyle="rgba(255,255,255,0.1)";roundRectPath(ctx,px,py,pw,L.progressHeight,L.progressHeight/2);ctx.fill();ctx.fillStyle=ACCENT;roundRectPath(ctx,px,py,pw*pr,L.progressHeight,L.progressHeight/2);ctx.fill();

    // Times (above progress bar) - alineados a los extremos reales de la barra
    const ty = py + (L.timeOffsetY ?? -18);
    ctx.fillStyle="rgba(250,250,250,0.9)";ctx.font=`500 ${L.timeSize}px ${MONO}`;ctx.textAlign="left";ctx.textBaseline="bottom";ctx.fillText(formatTime(at),px,ty);ctx.textAlign="right";ctx.fillText(formatTime(dur),maxX,ty);ctx.textBaseline="alphabetic";
  }

  _drawBioAndMP(t,fd){
    const ctx=this.ctx,{W}=this.layout,L=this.layout;const bp=this._appear(t,0.72);
    ctx.save();ctx.globalAlpha=bp.alpha*fd;ctx.translate(0,bp.offset);
    ctx.textAlign="center";ctx.textBaseline="top";

    // UNA SOLA LÍNEA: "Escuchá el beat completo en elbunker.com.ar"
    // El link va en celeste (LINK_BLUE), el resto en gris claro.
    const link=String(this.config.web||"elbunker.com.ar").replace(/^https?:\/\//i,"").replace(/^www\./i,"").replace(/\/+$/,"");
    const lead="Escuchá el beat completo en ";
    const bs=L.bioSize;
    ctx.font=`400 ${bs}px ${SANS}`;
    const leadW=measure(ctx,lead);
    ctx.font=`600 ${bs}px ${SANS}`;
    const linkW=measure(ctx,link);
    const iconSize=bs*0.9;
    const gapIcon=7;
    // Ancho total: icono + texto + link, centrado
    const total=iconSize+gapIcon+leadW+linkW;
    const startX=W/2-total/2;
    // Abajo de todo: arriba del logo / pie (no arriba del título).
    const textY = L.bioBottomTop ?? (L.logoTop - 90);
    const iconX=startX+iconSize/2;
    const iconY=textY+iconSize/2;
    // Ya no condiciona la posición del play (el play es fijo).
    this._bioBottom = null;

    // Icono INFO (i en círculo)
    ctx.save();
    ctx.strokeStyle=LIGHT;
    ctx.lineWidth=Math.max(1.5,iconSize*0.12);
    ctx.beginPath();ctx.arc(iconX,iconY,iconSize/2,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle=LIGHT;
    ctx.font=`600 ${iconSize*0.55}px ${SANS}`;
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText("i",iconX,iconY);
    ctx.restore();

    // Texto gris + link celeste, en la misma línea
    ctx.textAlign="left";ctx.textBaseline="top";
    ctx.fillStyle=LIGHT;ctx.font=`400 ${bs}px ${SANS}`;
    ctx.fillText(lead,startX+iconSize+gapIcon,textY);
    const linkX=startX+iconSize+gapIcon+leadW;
    ctx.fillStyle=LINK_BLUE;ctx.font=`600 ${bs}px ${SANS}`;
    ctx.fillText(link,linkX,textY);
    ctx.strokeStyle="rgba(90,169,255,0.5)";ctx.lineWidth=1.4;
    ctx.beginPath();ctx.moveTo(linkX,textY+bs*1.16);ctx.lineTo(linkX+linkW,textY+bs*1.16);ctx.stroke();
    ctx.restore();

    // Botón de pago (MercadoPago) - PRIMERO
    if(this.config.showMercadoPago!==false){
      const mp=this._appear(t,0.76);ctx.save();ctx.globalAlpha=mp.alpha*fd;ctx.translate(0,mp.offset);this._drawMPButton(W/2,L.mpTop);ctx.restore();
    }

    // 3 puntos breves DEBAJO del botón de pago (checks grises estilo web El Búnker)
    if(this.config.showMercadoPago!==false){
      const pp=this._appear(t,0.88);ctx.save();ctx.globalAlpha=pp.alpha*fd;ctx.translate(0,pp.offset);
      const labels=["Descarga inmediata","Licencia para uso comercial","Formato WAV"];
      const ps=L.mpPointSize,pgap=L.mpPointGap;
      ctx.font=`400 ${ps}px ${SANS}`;ctx.textAlign="left";ctx.textBaseline="middle";
      const checkSize=ps*0.9,tg=ps*0.55;
      const maxW=Math.max(...labels.map(lb=>measure(ctx,lb)));
      const startX=W/2-(checkSize+tg+maxW)/2;
      labels.forEach((lb,i)=>{
        const cy=L.mpPointsTop+i*pgap;
        // Checkmark gris
        ctx.strokeStyle="rgba(163,163,163,0.7)";
        ctx.lineWidth=Math.max(2,ps*0.12);
        ctx.lineCap="round";ctx.lineJoin="round";
        ctx.beginPath();
        ctx.moveTo(startX+checkSize*0.22,cy);
        ctx.lineTo(startX+checkSize*0.48,cy+checkSize*0.28);
        ctx.lineTo(startX+checkSize*0.82,cy-checkSize*0.3);
        ctx.stroke();
        ctx.fillStyle="rgba(250,250,250,0.8)";
        ctx.fillText(lb,startX+checkSize+tg,cy);
      });
      ctx.restore();
    }
  }

  _drawMPButton(cx,top){
    const ctx=this.ctx,L=this.layout;
    const w=L.mpBtnWidth,h=L.mpBtnHeight,r=L.mpBtnRadius,x=cx-w/2,y=top;

    // Botón blanco con sombra
    ctx.save();
    ctx.shadowColor="rgba(0,0,0,0.25)";
    ctx.shadowBlur=18;
    ctx.shadowOffsetY=6;
    roundRectPath(ctx,x,y,w,h,r);
    ctx.fillStyle=MP_WHITE;
    ctx.fill();
    ctx.restore();

    // "Pagar con" + logo (centrado en el botón)
    const txt="Pagar con";
    const ts=L.mpTextSize;
    ctx.font=`600 ${ts}px ${SANS}`;
    const tw=measure(ctx,txt);

    const lh=L.mpLogoHeight;
    const gap=L.mpGap;
    const rowW=tw+gap+lh*MP_LOGO_AR;
    const rowX=cx-rowW/2;
    const rowY=y+h/2;

    // Texto "Pagar con"
    ctx.fillStyle=MP_TEXT;
    ctx.font=`600 ${ts}px ${SANS}`;
    ctx.textAlign="left";
    ctx.textBaseline="middle";
    ctx.fillText(txt,rowX,rowY);

    // Logo MP (local mp.webp) - usa dimensiones naturales, fondo transparente
    const lx=rowX+tw+gap;
    const ly=rowY-lh/2;
    if(this._mpLogo && this._mpLogo.complete && this._mpLogo.naturalWidth>0){
      const actualW=lh*MP_LOGO_AR;
      ctx.save();
      ctx.globalCompositeOperation="source-over";
      ctx.drawImage(this._mpLogo,MP_LOGO_CROP.sx,MP_LOGO_CROP.sy,MP_LOGO_CROP.sw,MP_LOGO_CROP.sh,lx,ly,actualW,lh);
      ctx.restore();
    }

    // "Pago seguro" FUERA del botón, abajo, centrado
    const safeY=y+h+L.mpSafeGap;
    const ls=L.mpLockSize;
    const lt="Pago seguro";
    ctx.font=`400 ${ls}px ${SANS}`;
    const ltw=measure(ctx,lt);
    const lg=8;
    const lockGroupW=ls+lg+ltw;
    const lockX=cx-lockGroupW/2;
    const lockY=safeY+ls/2;

    // Candado dibujado (contorno limpio: arco + cuerpo + ojo de cerradura)
    ctx.save();
    ctx.strokeStyle=WHITE;
    ctx.fillStyle=WHITE;
    ctx.lineWidth=Math.max(1.8, ls*0.11);
    ctx.lineCap="round";
    ctx.lineJoin="round";
    const lcx=lockX+ls/2;
    const lcy=lockY;
    const bodyW=ls*0.68;
    const bodyH=ls*0.52;
    const bodyTop=lcy-ls*0.06;
    const shackleR=ls*0.24;
    const shackleTop=bodyTop-shackleR*0.35;
    // Arco superior (media luna)
    ctx.beginPath();
    ctx.arc(lcx, shackleTop, shackleR, Math.PI, 0);
    ctx.stroke();
    // Patas del arco hasta el cuerpo
    ctx.beginPath();
    ctx.moveTo(lcx-shackleR, shackleTop);
    ctx.lineTo(lcx-shackleR, bodyTop);
    ctx.moveTo(lcx+shackleR, shackleTop);
    ctx.lineTo(lcx+shackleR, bodyTop);
    ctx.stroke();
    // Cuerpo redondeado
    roundRectPath(ctx, lcx-bodyW/2, bodyTop, bodyW, bodyH, ls*0.12);
    ctx.fill();
    // Ojo de cerradura (círculo + ranura) en negro
    ctx.fillStyle=BLACK;
    ctx.beginPath();
    ctx.arc(lcx, bodyTop+bodyH*0.36, ls*0.055, 0, Math.PI*2);
    ctx.fill();
    roundRectPath(ctx, lcx-ls*0.028, bodyTop+bodyH*0.38, ls*0.056, bodyH*0.26, ls*0.028);
    ctx.fill();
    ctx.restore();

    // Texto "Pago seguro" (blanco para legibilidad)
    ctx.fillStyle=WHITE;
    ctx.font=`400 ${ls}px ${SANS}`;
    ctx.fillText(lt, lockX+ls+lg, lockY);
  }

  // --- Ajuste de posición del botón pausa (calce con el play nativo de IG) ---
  getPauseOffset(aspect=this.config.aspect){
    const o=this._pauseStore.offsets?.[aspect]||{};
    return {dx:Number(o.dx)||0,dy:Number(o.dy)||0};
  }
  isPauseLocked(){return !!this._pauseStore.locked;}
  setPauseOffset(dx,dy,{aspect=this.config.aspect,save=true}={}){
    dx=Math.round(Number(dx)||0);dy=Math.round(Number(dy)||0);
    if(!this._pauseStore.offsets)this._pauseStore.offsets={};
    this._pauseStore.offsets[aspect]={dx,dy};
    if(save)this._savePauseStore();
    if(!this.playing)this._drawPoster();
    this.dispatchEvent(new CustomEvent("bunker-pause-change",{bubbles:true,composed:true,detail:{...this.getPauseOffset(aspect),locked:this.isPauseLocked()}}));
    return {dx,dy};
  }
  setPauseLocked(locked){
    this._pauseStore.locked=!!locked;
    if(locked)this._pauseAdjust=false;
    this._savePauseStore();
    this._syncPauseCursor();
    this.dispatchEvent(new CustomEvent("bunker-pause-change",{bubbles:true,composed:true,detail:{...this.getPauseOffset(),locked:this.isPauseLocked()}}));
    return this._pauseStore.locked;
  }
  resetPauseOffset(){return this.setPauseOffset(0,0);}
  setPauseAdjust(on){
    this._pauseAdjust=!!on&&!this.isPauseLocked();
    this._syncPauseCursor();
    return this._pauseAdjust;
  }
  _savePauseStore(){
    try{localStorage.setItem(PAUSE_STORE_KEY,JSON.stringify(this._pauseStore));}catch{}
  }
  _syncPauseCursor(){
    if(!this.canvas)return;
    this.canvas.style.cursor=this.isPauseLocked()?"default":(this._pauseAdjust?"crosshair":"");
  }

  _padButtons(){
    const L=this.layout;
    const r=L.playRadius??70;
    // Posición FIJA (spec IG) + desplazamiento guardado (calce manual con el play de IG).
    const off=this.getPauseOffset();
    const cx=(L.playCenterX??540)+off.dx;
    const cy=(L.playCenterY??913)+off.dy;
    return [
      {id:"play",sym:"pause",x:cx,y:cy,r,label:""},
    ];
  }

  _drawPad(t,fd,at){
    const ctx=this.ctx;
    const b=this._padButtons()[0];
    if(!b) return;
    const cx=b.x, cy=b.y, r=b.r; // centro/diámetro fijos (spec 9:16)

    ctx.save();
    // 1) Liquid glass: fondo desenfocado detrás, recortado al círculo.
    // drawImage del propio canvas (ya renderizado) con blur, dentro del clip.
    ctx.save();
    ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.closePath();ctx.clip();
    ctx.filter="blur(25px)";
    ctx.drawImage(this.canvas,0,0);
    ctx.filter="none";
    // Tinte blanco encima al 10%
    ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);
    ctx.fillStyle="rgba(255,255,255,0.10)";
    ctx.fill();
    ctx.restore();

    // 2) Borde: 2px blanco 35% + reflejo superior izquierdo ~55%
    ctx.save();
    ctx.lineWidth=2;
    ctx.strokeStyle="rgba(255,255,255,0.35)";
    ctx.beginPath();ctx.arc(cx,cy,r-1,0,Math.PI*2);ctx.stroke();
    // Reflejo más marcado en el arco superior izquierdo
    ctx.strokeStyle="rgba(255,255,255,0.55)";
    ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(cx,cy,r-1,Math.PI*1.0,Math.PI*1.55);ctx.stroke();
    ctx.restore();

    // 3) Ícono pausa "II" (siempre visible, sin animación/fade/pulso)
    const barW=12, barH=54, barR=6, gap=14; // separación entre centros = 26
    const totalW=barW*2+gap;
    const leftX=cx-totalW/2;
    const topY=cy-barH/2;
    ctx.fillStyle="#FFFFFF";
    roundRectPath(ctx,leftX,topY,barW,barH,barR);ctx.fill();
    roundRectPath(ctx,leftX+barW+gap,topY,barW,barH,barR);ctx.fill();

    ctx.restore();
  }

  /**
   * Columna derecha de Instagram dibujada EN EL CANVAS (parte del video exportado).
   * Acá vive el control de velocidad "2x" + la leyenda "MANTENER".
   *
   * - El chip 2x se posiciona con L.speedX / L.speedY, alineado con la parte
   *   baja de la publicación (bloque de pago), nunca en la zona alta del título.
   * - "MANTENER" va DEBAJO del chip y usa SANS con weight 700, equivalente al
   *   contador de likes del overlay HTML (font-weight 700 / font-size 11px).
   * - Los likes / comentarios / compartir siguen en el overlay HTML para no
   *   duplicar iconos; este método sólo agrega el control de velocidad.
   */
  _drawActionColumn(t,fd){
    const ctx=this.ctx,L=this.layout;
    const app=this._appear(t,0.72);
    if(app.alpha<=0)return;

    const cx=L.speedX??L.actionsX??L.padRightX;
    const cy=L.speedY??L.actionsTop;
    const r=L.speedRadius??36;
    const labelSize=L.speedLabelSize??18;
    const labelGap=L.speedLabelGap??10;

    ctx.save();
    ctx.globalAlpha=app.alpha*fd;
    ctx.translate(0,app.offset);
    ctx.textAlign="center";
    ctx.textBaseline="middle";

    // Estado activo: chip blanco con texto oscuro (igual que IG).
    const live=this.playing&&!this.recording;
    const rate=live?this.audio.playbackRate:1;
    const fast=rate>1;
    const hit=this._hit?.id==="fast"&&performance.now()-this._hit.at<180;
    const rr=r*(hit?0.94:1);

    // Liquid glass (mismo estilo que el botón de pausa): blur del fondo + tinte + borde + reflejo.
    ctx.save();
    ctx.beginPath();ctx.arc(cx,cy,rr,0,Math.PI*2);ctx.closePath();ctx.clip();
    ctx.filter="blur(25px)";
    ctx.drawImage(this.canvas,0,0);
    ctx.filter="none";
    ctx.beginPath();ctx.arc(cx,cy,rr,0,Math.PI*2);
    ctx.fillStyle=fast?"rgba(250,250,250,0.92)":"rgba(255,255,255,0.10)";
    ctx.fill();
    ctx.restore();

    // Borde 2px + reflejo superior izquierdo
    ctx.save();
    ctx.lineWidth=2;
    ctx.strokeStyle=fast?"rgba(255,255,255,0.75)":"rgba(255,255,255,0.35)";
    ctx.beginPath();ctx.arc(cx,cy,rr-1,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle=fast?"rgba(255,255,255,0.95)":"rgba(255,255,255,0.55)";
    ctx.beginPath();ctx.arc(cx,cy,rr-1,Math.PI*1.0,Math.PI*1.55);ctx.stroke();
    ctx.restore();

    // Texto "2x" centrado dentro del chip
    ctx.font=`800 ${Math.round(r*0.78)}px ${SANS}`;
    ctx.fillStyle=fast?"#090909":"#ffffff";
    ctx.fillText("2x",cx,cy+r*0.02);

    // "MANTENER" DEBAJO del chip, misma tipografía que los contadores de acciones.
    ctx.font=`700 ${labelSize}px ${SANS}`;
    ctx.fillStyle="#ffffff";
    ctx.shadowColor="rgba(0,0,0,0.7)";ctx.shadowBlur=6;ctx.shadowOffsetY=1;
    ctx.textBaseline="top";
    ctx.fillText("MANTENER",cx,cy+rr+labelGap);
    ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.restore();
  }

  // New enhanced controls: Mute, Play/Pause, Speed, Info, Right Action Bar (Instagram-style)
  _drawNewControls(t,fd,at){

    if(!this._infoOpen)return;
    const ctx=this.ctx,W=this.layout.W,H=this.layout.H;
    const app=this._appear(0,0.3);
    ctx.save();ctx.globalAlpha=app.alpha*fd;
    // Overlay
    ctx.fillStyle="rgba(0,0,0,0.7)";ctx.fillRect(0,0,W,H);
    // Modal panel
    const panelW=Math.min(600,W-80);
    const panelX=(W-panelW)/2;
    const panelY=100;
    const panelH=H-200;
    ctx.fillStyle="#141416";roundRectPath(ctx,(W-panelW)/2,100,panelW,H-200,20);ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,0.1)";ctx.lineWidth=1;roundRectPath(ctx,(W-panelW)/2,100,panelW,H-200,20);ctx.stroke();
    // Close button
    ctx.fillStyle="rgba(255,255,255,0.3)";ctx.font="24px Arial";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText("×",W-60,130);
    // Title
    ctx.fillStyle=WHITE;ctx.font=`700 28px ${BRAND_FONT}, ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";
    ctx.fillText(this.beat?.title||"Beat",W/2,150);
    // Genre/Type
    ctx.fillStyle=LIGHT;ctx.font=`600 18px ${SANS}`;ctx.textAlign="center";ctx.letterSpacing="5px";
    const genreText=`${(this.beat?.genreName||this.beat?.genreSlug||"BEAT").toUpperCase()}`;
    ctx.fillText(genreText,W/2,190);
    ctx.letterSpacing="0px";
    // Meta
    const metaParts=[this.beat?.bpm?`${this.beat.bpm} BPM`:null,this.beat?.musicalKey||null].filter(Boolean);
    if(metaParts.length){ctx.fillStyle=LIGHT;ctx.font=`400 20px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";ctx.fillText(metaParts.join("  ·  "),W/2,230);}
    // Author
    if(this.beat?.authors?.length){ctx.fillStyle=LIGHT;ctx.font=`400 18px ${SANS}`;ctx.textAlign="center";ctx.fillText(`Producido por: ${this.beat.authors.join(" y ")}`,W/2,260);}
    // Description
    if(this.beat?.description){ctx.fillStyle=LIGHT;ctx.font=`400 16px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";const lines=this._wrapText(ctx,this.beat.description,panelW-80);lines.forEach((l,i)=>ctx.fillText(l,W/2,320+i*24));}
    // License info
    if(this.beat?.licenses?.length){
      const y=H-200;
      ctx.fillStyle=LIGHT;ctx.font=`500 16px ${SANS}`;ctx.textAlign="center";ctx.fillText("Licencias disponibles",W/2,y);
      this.beat.licenses.slice(0,2).forEach((lic,i)=>{
        const ly=y+40+i*50;
        ctx.fillStyle="#1a1a1e";roundRectPath(ctx,W/2-250,ly,500,40,8);ctx.fill();
        ctx.fillStyle=WHITE;ctx.font=`600 16px ${SANS}`;ctx.letterSpacing="2px";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(lic.type.toUpperCase(),W/2-180,ly+20);
        ctx.fillStyle=LIGHT;ctx.font=`400 14px ${SANS}`;ctx.letterSpacing="0px";ctx.fillText(lic.type==="stems"?"Pistas separadas en ZIP":"Audio de alta calidad",W/2+60,ly+20);
      });
    }

    // --- Copy Description button ---
    const copyBtnY=H-60;
    const copyBtnW=280,copyBtnH=40,copyBtnX=W/2-copyBtnW/2;
    const hover=this._copyBtnHover||false;
    ctx.fillStyle=hover?ACCENT:"rgba(236,72,153,0.15)";
    roundRectPath(ctx,copyBtnX,copyBtnY,copyBtnW,copyBtnH,8);ctx.fill();
    ctx.strokeStyle=ACCENT;ctx.lineWidth=hover?2:1;roundRectPath(ctx,copyBtnX,copyBtnY,copyBtnW,copyBtnH,8);ctx.stroke();
    ctx.fillStyle=hover?WHITE:ACCENT;ctx.font=`600 16px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(this._copyBtnState?"✅ Copiado!":"📋 Copiar descripción",W/2,copyBtnY+copyBtnH/2);

    ctx.restore();
  }

  // Comment drawer
  _drawCommentsDrawer(t,fd){
    if(!this._commentsOpen)return;
    const ctx=this.ctx,W=this.layout.W,H=this.layout.H;
    const app=this._appear(0,0.3);
    ctx.save();ctx.globalAlpha=app.alpha*fd;
    // Overlay
    ctx.fillStyle="rgba(0,0,0,0.7)";ctx.fillRect(0,0,W,H);
    // Drawer panel (from right)
    const drawerW=Math.min(400,W-40);
    const drawerX=W-drawerW;
    ctx.fillStyle="#141416";ctx.fillRect(drawerX,0,drawerW,H);
    ctx.strokeStyle="rgba(255,255,255,0.1)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(drawerX,0);ctx.lineTo(drawerX,H);ctx.stroke();
    // Header
    ctx.fillStyle=WHITE;ctx.font=`600 20px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";
    ctx.fillText("Comentarios",W-drawerW/2,30);
    // Close
    ctx.fillStyle="rgba(255,255,255,0.3)";ctx.font="24px Arial";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText("×",W-30,40);
    // Comments list
    let y=90;
    this._comments.forEach(c=>{
      ctx.fillStyle=WHITE;ctx.font=`600 14px ${SANS}`;ctx.textAlign="left";ctx.textBaseline="top";
      ctx.fillText(c.user,drawerX+20,y);
      ctx.fillStyle=LIGHT;ctx.font=`400 13px ${SANS}`;ctx.fillText(c.text,drawerX+20,y+24);
      ctx.fillStyle="rgba(163,163,163,0.5)";ctx.font=`10px ${SANS}`;ctx.textAlign="right";ctx.fillText(c.time,W-20,y+10);
      y+=60;
    });
    // Input area
    const inputY=H-100;
    ctx.fillStyle="#1a1a1e";roundRectPath(ctx,W-380,inputY,360,80,12);ctx.fill();
    ctx.fillStyle="rgba(255,255,255,0.3)";ctx.font="14px ${SANS}";ctx.textAlign="left";ctx.textBaseline="middle";
    ctx.fillText("Escribe un comentario...",W-360,inputY+40);
    // Post button
    ctx.fillStyle="#ec4899";roundRectPath(ctx,W-80,inputY+20,60,40,8);ctx.fill();
    ctx.fillStyle=WHITE;ctx.font="600 14px ${SANS}";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("Publicar",W-50,inputY+40);
    ctx.restore();
  }


  // Info modal/drawer
  _drawInfoModal(t,fd){
    if(!this._infoOpen)return;
    const ctx=this.ctx,W=this.layout.W,H=this.layout.H,L=this.layout;
    const app=this._appear(0,0.3);
    ctx.save();ctx.globalAlpha=app.alpha*fd;
    // Overlay
    ctx.fillStyle="rgba(0,0,0,0.7)";ctx.fillRect(0,0,W,H);
    // Modal panel
    const panelW=Math.min(600,W-80);
    const panelX=(W-panelW)/2;
    const panelY=100;
    const panelH=H-200;
    ctx.fillStyle="#141416";roundRectPath(ctx,(W-panelW)/2,100,panelW,H-200,20);ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,0.1)";ctx.lineWidth=1;roundRectPath(ctx,(W-panelW)/2,100,panelW,H-200,20);ctx.stroke();
    // Close button
    ctx.fillStyle="rgba(255,255,255,0.3)";ctx.font="24px Arial";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText("×",W-60,130);
    // Title
    ctx.fillStyle=WHITE;ctx.font=`700 28px ${BRAND_FONT}, ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";
    ctx.fillText(this.beat?.title||"Beat",W/2,150);
    // Genre/Type
    ctx.fillStyle=LIGHT;ctx.font=`600 18px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";ctx.letterSpacing="5px";
    const genreText=`${(this.beat?.genreName||this.beat?.genreSlug||"BEAT").toUpperCase()}`;
    ctx.fillText(genreText,W/2,190);
    ctx.letterSpacing="0px";
    // Meta
    const metaParts=[this.beat?.bpm?`${this.beat.bpm} BPM`:null,this.beat?.musicalKey||null].filter(Boolean);
    if(metaParts.length){ctx.fillStyle=LIGHT;ctx.font=`400 20px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";ctx.fillText(metaParts.join("  ·  "),W/2,230);}
    // Author
    if(this.beat?.authors?.length){ctx.fillStyle=LIGHT;ctx.font=`400 18px ${SANS}`;ctx.textAlign="center";ctx.fillText(`Producido por: ${this.beat.authors.join(" y ")}`,W/2,260);}
    // Description
    if(this.beat?.description){ctx.fillStyle=LIGHT;ctx.font=`400 16px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="top";const lines=this._wrapText(ctx,this.beat.description,panelW-80);lines.forEach((l,i)=>ctx.fillText(l,W/2,320+i*24));}
    // License info
    if(this.beat?.licenses?.length){
      const y=H-200;
      ctx.fillStyle=LIGHT;ctx.font=`500 16px ${SANS}`;ctx.textAlign="center";ctx.fillText("Licencias disponibles",W/2,y);
      this.beat.licenses.slice(0,2).forEach((lic,i)=>{
        const ly=y+40+i*50;
        ctx.fillStyle="#1a1a1e";roundRectPath(ctx,W/2-250,ly,500,40,8);ctx.fill();
        ctx.fillStyle=WHITE;ctx.font=`600 16px ${SANS}`;ctx.letterSpacing="2px";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(lic.type.toUpperCase(),W/2-180,ly+20);
        ctx.fillStyle=LIGHT;ctx.font=`400 14px ${SANS}`;ctx.letterSpacing="0px";ctx.fillText(lic.type==="stems"?"Pistas separadas en ZIP":"Audio de alta calidad",W/2+60,ly+20);
      });
    }

    // --- Copy Description button ---
    const copyBtnY=H-60;
    const copyBtnW=280,copyBtnH=40,copyBtnX=W/2-copyBtnW/2;
    const hover=this._copyBtnHover||false;
    ctx.fillStyle=hover?ACCENT:"rgba(236,72,153,0.15)";
    roundRectPath(ctx,copyBtnX,copyBtnY,copyBtnW,copyBtnH,8);ctx.fill();
    ctx.strokeStyle=ACCENT;ctx.lineWidth=hover?2:1;roundRectPath(ctx,copyBtnX,copyBtnY,copyBtnW,copyBtnH,8);ctx.stroke();
    ctx.fillStyle=hover?WHITE:ACCENT;ctx.font=`600 16px ${SANS}`;ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(this._copyBtnState?"✅ Copiado!":"📋 Copiar descripción",W/2,copyBtnY+copyBtnH/2);

    ctx.restore();
  }

  _generateDescriptions(){
    const b=this.beat;if(!b)return[];
    const title=(b.title||"Beat").replace(/^💿\s*"/,"").replace(/^🐐\s*"/,"").replace(/^🐉\s*"/,"").replace(/".*$/,"").trim();
    const genre=(b.genreName||b.genreSlug||"Beat").toUpperCase();
    const bpm=b.bpm?`${b.bpm} BPM`:"—";
    const key=b.musicalKey||"–";
    const maker=(b.authors?.[0]||"El Búnker").split(" ")[0];
    const price=b.priceArs||35000;
    const priceFmt=new Intl.NumberFormat("es-AR").format(price);
    const web=this.config.web||"elbunker.com.ar";
    const cta="📩 Enviá tu consulta por aquí";
    const keyEmoji={"A":"🅰️","A#":"🅰️","Bb":"🅱️","B":"🅱️","C":"🅲","C#":"🅲","Db":"🅳","D":"🅳","D#":"🅳","Eb":"🅴","E":"🅴","F":"🅵","F#":"🅵","Gb":"🅶","G":"🅶","G#":"🅶","Ab":"🅰️"}[key.replace(/m$/,"")]||"🎹";
    const base=`${title} — ${genre} ${keyEmoji} ${key} · ${bpm}`;

    const reasons=[
      "Evitás problemas de copyright y strikes 🎯",
      "Instrumentales que no se viralizan antes de tu release 🔒",
      "Monetizás tu música sin reclamos de terceros 💰",
      "Proyectos únicos con beats que no usan 1000 personas más ✨"
    ];

    return [
      `${base}\n\nProducido por ${maker} 🎧\nLicencias comerciales desde $${priceFmt} ARS 📝\n\n${reasons[0]}\n\n${cta}: ${web}`,
      `${base}\n\nBeatmaker: ${maker} 🎹\nLicencias desde $${priceFmt} ARS 💎\n\n${reasons[1]}\n\n${cta}: ${web}`,
      `${base}\n\n${maker} en la producción 🔥\nComercial desde $${priceFmt} ARS 📄\n\n${reasons[2]}\n\n${cta}: ${web}`,
      `${base}\n\nHecho por ${maker} 🎵\nLicencia WAV desde $${priceFmt} ARS ✅\n\n${reasons[3]}\n\n${cta}: ${web}`
    ];
  }

  _drawGrain(t){const ctx=this.ctx,{W,H}=this.layout,i=Math.floor(t*8)%this._noise.length,tl=this._noise[i],pt=this._noisePatterns?.[i]??ctx.createPattern(tl,"repeat");if(!pt)return;const ox=(t*173)%tl.width,oy=(t*97)%tl.height;ctx.save();ctx.globalAlpha=0.035;ctx.translate(-ox,-oy);ctx.fillStyle=pt;ctx.fillRect(0,0,W+tl.width,H+tl.height);ctx.restore();}

  _drawSafeArea(){
    const ctx=this.ctx,{W,H}=this.layout,L=this.layout;
    ctx.save();ctx.strokeStyle="rgba(255,255,255,0.5)";ctx.lineWidth=2;ctx.setLineDash([16,12]);ctx.textBaseline="top";ctx.font=`600 18px ${SANS}`;ctx.letterSpacing="3px";
    // Perfil 4:5
    const pf=Math.round(W*1.25),pt=Math.round((H-pf)/2);ctx.strokeStyle="rgba(255,255,255,0.25)";ctx.strokeRect(1,pt,W-2,pf);ctx.fillStyle="rgba(255,255,255,0.5)";ctx.textAlign="right";ctx.fillText("PERFIL 4:5",W-20,pt+12);
    // UI Reels
    // UI inferior de IG (usuario, caption, audio, barra): ultimos ~470px del lienzo.
    const ut=Math.min(H-2,L.safe.bottom+30);ctx.setLineDash([]);ctx.fillStyle="rgba(255,255,255,0.08)";ctx.fillRect(0,ut,W,H-ut);ctx.fillStyle="rgba(255,255,255,0.4)";ctx.fillText("UI REELS",W-20,ut-28);
    // Safe zone
    ctx.setLineDash([16,12]);ctx.strokeStyle="rgba(255,255,255,0.7)";ctx.strokeRect(L.margin,L.safe.top,W-L.margin*2,L.safe.bottom-L.safe.top);ctx.textAlign="left";ctx.fillStyle="rgba(255,255,255,0.85)";ctx.fillText("ZONA SEGURA",L.margin+4,L.safe.top-28);
    // Right limit
    ctx.strokeStyle="rgba(255,255,255,0.15)";ctx.strokeRect(L.safe.right,L.safe.top,1,L.safe.bottom-L.safe.top);
    ctx.setLineDash([]);ctx.letterSpacing="0px";ctx.restore();
  }

  _amplitude(){if(!this._analyser)return 0;this._analyser.getByteTimeDomainData(this._timeData);let s=0;for(const v of this._timeData){const n=(v-128)/128;s+=n*n;}const r=Math.sqrt(s/this._timeData.length),t=clamp(r*3.4,0,1);this._amp+=(t-this._amp)*0.35;return this._amp;}
}

if(!customElements.get("ig-beat-video"))customElements.define("ig-beat-video",BeatVideoComposer);
