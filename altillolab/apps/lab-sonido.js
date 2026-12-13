/* Sonido común de las herramientas de AltilloLAB (Estudio, Atlas, Termograma).
   Sintetizadores sencillos hechos con Web Audio: sin muestras ni librerías.
   Todas las funciones reciben el contexto (ctx) y el destino, así sirven igual
   para tocar en directo que para exportar con un OfflineAudioContext. */
(function(){
'use strict';
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const ruidos = new WeakMap();
function ruido(ctx){
  let b = ruidos.get(ctx);
  if(!b){
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ruidos.set(ctx, b);
  }
  return b;
}

/* ---------- instrumentos melódicos ---------- */
const INSTRUMENTOS = [
  {id:'piano',  nombre:'Piano sencillo'},
  {id:'teclas', nombre:'Teclado eléctrico'},
  {id:'organo', nombre:'Órgano'},
  {id:'colchon',nombre:'Colchón (pad)'},
  {id:'violin',nombre:'Violín'},
  {id:'cello',nombre:'Violonchelo'},
  {id:'cuerdas',nombre:'Sección de cuerdas'},
  {id:'pizz',nombre:'Cuerdas · pizzicato'},
  {id:'cuerda', nombre:'Cuerda pulsada'},
  {id:'bajo',   nombre:'Bajo'},
  {id:'silbo',  nombre:'Silbido (melodía)'},
  {id:'bateria',nombre:'Batería y percusión'}
];
// receta de cada sonido: osciladores [tipo, múltiplo de frecuencia, nivel, desafinación], filtro y envolvente
const RECETA = {
  piano:  {osc:[['triangle',1,1,0],['sine',2,.28,4],['sine',3,.08,0]], lp:[3200,900], a:.006, d:1.6, s:.0, r:.25, vol:.30},
  teclas: {osc:[['sine',1,1,0],['sine',4,.16,0],['triangle',1,.3,6]],   lp:[2600,1400], a:.004, d:2.2, s:.0, r:.3, vol:.30},
  organo: {osc:[['sine',1,1,0],['sine',2,.5,0],['sine',3,.25,0],['sine',4,.12,0]], lp:[5000,5000], a:.012, d:.1, s:1, r:.08, vol:.17},
  colchon:{osc:[['sawtooth',1,.6,-8],['sawtooth',1,.6,8],['triangle',.5,.4,0]], lp:[1300,1300], a:.25, d:.4, s:.85, r:.7, vol:.14},
  violin: {osc:[['sawtooth',1,.72,0],['triangle',1,.34,2],['sine',2,.16,0]], lp:[1700,4200], a:.073,d:.24,s:.78,r:.2,vol:.21,arco:9},
  cello:  {osc:[['sawtooth',1,.65,0],['triangle',1,.58,-2],['sine',2,.26,1],['sine',3,.11,0]],lp:[850,2200],a:.108,d:.3,s:.84,r:.33,vol:.23,arco:6},
  cuerdas:{osc:[['sawtooth',1,.44,-7],['sawtooth',1,.53,5],['triangle',1,.63,0],['sine',2,.18,-4]],lp:[1150,3350],a:.164,d:.55,s:.82,r:.52,vol:.19,arco:4},
  pizz:   {osc:[['triangle',1,1,0],['sawtooth',1,.39,3],['sine',2,.32,-1]],lp:[6100,570],a:.005,d:.38,s:0,r:.14,vol:.31},
  cuerda: {osc:[['sawtooth',1,.8,0],['square',1,.25,3]], lp:[4200,500], a:.003, d:.9, s:.0, r:.15, vol:.22},
  bajo:   {osc:[['sawtooth',1,.7,0],['sine',1,1,0]], lp:[900,260], a:.005, d:.5, s:.55, r:.1, vol:.36},
  silbo:  {osc:[['sine',1,1,0],['triangle',1,.15,0]], lp:[4000,4000], a:.04, d:.2, s:.9, r:.12, vol:.22, vibrato:true}
};

/* Arranca una voz. Si dur es null se queda sonando hasta llamar a .soltar(). */
function voz(ctx, dest, inst, midi, t, dur, vel){
  const R = RECETA[inst] || RECETA.piano;
  vel = vel == null ? .8 : vel;
  t = Math.max(t || 0, ctx.currentTime);
  const f = hz(midi), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.Q.value = .7;
  const brillo = Math.min(1.6, Math.max(.6, 1.25 - (midi - 60) / 60));
  lp.frequency.setValueAtTime(Math.min(16000, R.lp[0] * brillo * (0.6 + vel * .6)), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(120, R.lp[1] * brillo), t + Math.max(.05, R.d));
  const oscs = R.osc.map(([tipo, mult, nivel, des]) => {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = tipo; o.frequency.value = f * mult; o.detune.value = des; og.gain.value = nivel;
    o.connect(og); og.connect(lp); o.start(t); return o;
  });
  if(R.arco){
    const l=ctx.createOscillator(), profundidad=ctx.createGain();
    l.frequency.value=inst==='cello'?4.7:5.45;
    profundidad.gain.setValueAtTime(0,t);
    profundidad.gain.linearRampToValueAtTime(R.arco,t+.38);
    l.connect(profundidad);
    oscs.forEach(o=>profundidad.connect(o.detune));
    l.start(t); oscs.push(l);
  }
  if(R.vibrato){
    const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2; lg.gain.value = f * .006;
    l.connect(lg); oscs.forEach(o => lg.connect(o.frequency)); l.start(t); oscs.push(l);
  }
  lp.connect(g); g.connect(dest);
  const pico = R.vol * vel, sost = Math.max(.0001, pico * R.s);
  g.gain.setValueAtTime(0, t);
  const ataque=dur==null?R.a:Math.min(R.a,Math.max(.003,dur*.45));
  g.gain.linearRampToValueAtTime(pico, t + ataque);
  g.gain.setTargetAtTime(sost, t + ataque, Math.max(.02, R.d / 3));
  function soltar(cuando){
    const tf = Math.max(cuando == null ? ctx.currentTime : cuando, t + .002);
    const v=tf<t+ataque?pico*(tf-t)/ataque:sost+(pico-sost)*Math.exp(-(tf-t-ataque)/Math.max(.02,R.d/3));
    g.gain.cancelScheduledValues(tf);
    if(tf<=t+ataque)g.gain.linearRampToValueAtTime(v,tf);
    else g.gain.setValueAtTime(v,tf);
    g.gain.setTargetAtTime(0, tf, Math.max(.01, R.r / 3));
    oscs.forEach(o => { try{ o.stop(tf + R.r * 2 + .05); }catch(e){} });
  }
  if(dur != null) soltar(t + Math.max(.03, dur));
  return {soltar, cortar(){
    const ahora=ctx.currentTime;
    g.gain.cancelScheduledValues(ahora);
    if(ahora<=t)g.gain.setValueAtTime(0,ahora);
    else g.gain.setTargetAtTime(0,ahora,.007);
    oscs.forEach(o=>{try{o.stop(ahora+.04);}catch{}});
  }};
}

/* ---------- batería y percusión ---------- */
// número MIDI (General MIDI) de cada pieza: así el MIDI exportado se entiende en cualquier programa
const PIEZAS = [
  {id:'bombo',   nombre:'Bombo',          midi:36},
  {id:'aro',     nombre:'Aro',            midi:37},
  {id:'caja',    nombre:'Caja',           midi:38},
  {id:'palmas',  nombre:'Palmas',         midi:39},
  {id:'charles', nombre:'Charles cerrado',midi:42},
  {id:'abierto', nombre:'Charles abierto',midi:46},
  {id:'tom',     nombre:'Tom / tambor',   midi:45},
  {id:'plato',   nombre:'Plato (ride)',   midi:51},
  {id:'pandereta',nombre:'Pandereta',     midi:54},
  {id:'cencerro',nombre:'Cencerro',       midi:56},
  {id:'congaA',  nombre:'Conga aguda',    midi:63},
  {id:'congaG',  nombre:'Conga grave',    midi:64},
  {id:'sacudidor',nombre:'Maraca / güiro',midi:70},
  {id:'clave',   nombre:'Clave',          midi:75}
];
const PIEZA_POR_MIDI = {}; PIEZAS.forEach(p => PIEZA_POR_MIDI[p.midi] = p.id);

function tono(ctx, dest, t, f0, f1, caida, dur, vol, tipo){
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + caida);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .02);
}
function soplo(ctx, dest, t, tipoFiltro, frec, q, dur, vol, ataque){
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = ruido(ctx); f.type = tipoFiltro; f.frequency.value = frec; f.Q.value = q || .7;
  if(ataque){ g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + ataque); } else g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
function golpe(ctx, dest, pieza, t, vel){
  vel = vel == null ? .8 : vel; t = Math.max(t || 0, ctx.currentTime);
  if(typeof pieza === 'number') pieza = PIEZA_POR_MIDI[pieza] || 'aro';
  const v = vel;
  switch(pieza){
    case 'bombo':    tono(ctx, dest, t, 150, 42, .09, .34, .95 * v); soplo(ctx, dest, t, 'lowpass', 900, .7, .02, .25 * v); break;
    case 'caja':     tono(ctx, dest, t, 240, 170, .05, .12, .4 * v, 'triangle'); soplo(ctx, dest, t, 'highpass', 1500, .6, .19, .5 * v); break;
    case 'aro':      tono(ctx, dest, t, 820, 780, .02, .05, .35 * v, 'triangle'); soplo(ctx, dest, t, 'bandpass', 2400, 3, .03, .35 * v); break;
    case 'palmas':   [0, .011, .023].forEach(d => soplo(ctx, dest, t + d, 'bandpass', 1300, 1.4, .09, .42 * v)); break;
    case 'charles':  soplo(ctx, dest, t, 'highpass', 7500, .8, .045, .26 * v); break;
    case 'abierto':  soplo(ctx, dest, t, 'highpass', 6500, .8, .3, .24 * v); break;
    case 'plato':    soplo(ctx, dest, t, 'bandpass', 5200, 1.2, .5, .16 * v); tono(ctx, dest, t, 3100, 3050, .1, .25, .03 * v, 'square'); break;
    case 'tom':      tono(ctx, dest, t, 190, 95, .12, .3, .7 * v); break;
    case 'pandereta':soplo(ctx, dest, t, 'bandpass', 8200, 2.5, .11, .28 * v); break;
    case 'cencerro': tono(ctx, dest, t, 560, 560, .1, .22, .16 * v, 'square'); tono(ctx, dest, t, 845, 845, .1, .22, .12 * v, 'square'); break;
    case 'congaA':   tono(ctx, dest, t, 340, 300, .04, .16, .6 * v); soplo(ctx, dest, t, 'bandpass', 1800, 2, .02, .2 * v); break;
    case 'congaG':   tono(ctx, dest, t, 215, 180, .06, .24, .7 * v); break;
    case 'sacudidor':soplo(ctx, dest, t, 'highpass', 5200, .7, .07, .2 * v, .012); break;
    case 'clave':    tono(ctx, dest, t, 2450, 2450, .02, .07, .34 * v, 'triangle'); break;
    default:         tono(ctx, dest, t, 600, 500, .03, .06, .3 * v, 'triangle');
  }
}
function clic(ctx, dest, t, fuerte){ tono(ctx, dest, t, fuerte ? 1760 : 1175, fuerte ? 1760 : 1175, .01, .05, fuerte ? .3 : .18, 'square'); }

/* nota de cualquier instrumento, con duración conocida */
function nota(ctx, dest, inst, midi, t, dur, vel){
  if(inst === 'bateria'){ golpe(ctx, dest, midi, t, vel); return null; }
  return voz(ctx, dest, inst, midi, t, dur, vel);
}

/* ---------- WAV de 16 bits a partir de un AudioBuffer o de canales sueltos ---------- */
function wav(canales, frecuencia){
  const n = canales[0].length, nc = canales.length, bytes = n * nc * 2;
  const buf = new ArrayBuffer(44 + bytes), v = new DataView(buf);
  const txt = (p, s) => { for(let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
  txt(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); txt(8, 'WAVE'); txt(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, nc, true); v.setUint32(24, frecuencia, true);
  v.setUint32(28, frecuencia * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true);
  txt(36, 'data'); v.setUint32(40, bytes, true);
  let p = 44;
  for(let i = 0; i < n; i++) for(let c = 0; c < nc; c++){
    const x = Math.max(-1, Math.min(1, canales[c][i])); v.setInt16(p, x < 0 ? x * 0x8000 : x * 0x7fff, true); p += 2;
  }
  return new Blob([buf], {type:'audio/wav'});
}
function wavDeBuffer(b){
  const cs = []; for(let c = 0; c < b.numberOfChannels; c++) cs.push(b.getChannelData(c));
  return wav(cs, b.sampleRate);
}

/* contexto compartido para las apps que solo tocan en directo */
let comun = null;
function contexto(){
  if(!comun){ const A = window.AudioContext || window.webkitAudioContext; comun = new A(); }
  if(comun.state === 'suspended') comun.resume();
  return comun;
}

/* La misma guía tonal para los dos editores. Cada fila conserva su número MIDI. */
const NOTAS = ['Do','Do♯','Re','Mi♭','Mi','Fa','Fa♯','Sol','La♭','La','Si♭','Si'];
const ESCALAS = [
  {id:'mayor', nombre:'Mayor', s:[0,2,4,5,7,9,11]}, {id:'menor', nombre:'Menor', s:[0,2,3,5,7,8,10]},
  {id:'dorica', nombre:'Dórica', s:[0,2,3,5,7,9,10]}, {id:'frigia', nombre:'Frigia', s:[0,1,3,5,7,8,10]},
  {id:'fdom', nombre:'Flamenca (frigia mayor)', s:[0,1,4,5,7,8,10]}, {id:'mixolidia', nombre:'Mixolidia', s:[0,2,4,5,7,9,10]},
  {id:'lidia', nombre:'Lidia', s:[0,2,4,6,7,9,11]}, {id:'armonica', nombre:'Menor armónica', s:[0,2,3,5,7,8,11]},
  {id:'pmay', nombre:'Pentatónica mayor', s:[0,2,4,7,9]}, {id:'pmen', nombre:'Pentatónica menor', s:[0,3,5,7,10]},
  {id:'blues', nombre:'Blues', s:[0,3,5,6,7,10]}
];
const naturales=[0,2,4,5,7,9,11], cacheEscalas=new Map();
function escalaMusical(tonica,id){
  const e=ESCALAS.find(x=>x.id===id)||ESCALAS[0];
  const raiz=Number.isInteger(tonica)&&tonica>=0&&tonica<12?tonica:0;
  const clave=raiz+':'+e.id;
  if(cacheEscalas.has(clave))return cacheEscalas.get(clave);
  const pcs=e.s.map(i=>(i+raiz)%12), conjunto=new Set(pcs);
  const primera=naturales.findIndex(n=>NOTAS[n]===NOTAS[raiz].replace(/[♯♭]/,''));
  const grados=({pmay:[0,1,2,4,5],pmen:[0,2,3,4,6],blues:[0,2,3,4,4,6]})[e.id]||[0,1,2,3,4,5,6];
  const etiquetas=NOTAS.slice(), alteraciones=Array(12).fill(0);
  pcs.forEach((pc,i)=>{
    const natural=naturales[(primera+grados[i])%7];
    const d=(pc-natural+18)%12-6;
    etiquetas[pc]=NOTAS[natural]+(d<0?'♭':'♯').repeat(Math.abs(d));
    alteraciones[pc]=d;
  });
  const tipo=m=>m%12===raiz?'raiz':conjunto.has(m%12)?'diatonica':'ajena';
  const nombre=(m,oct=false)=>etiquetas[m%12]+(oct?Math.floor((m-alteraciones[m%12])/12)-1:'');
  function filas(min,max,solo){
    const r=[];
    for(let m=max;m>=min;m--)if(!solo||conjunto.has(m%12))r.push(m);
    return r;
  }
  function cercana(m){
    for(let i=0;i<12;i++)for(const p of [m-i,m+i])if(p>=0&&p<=127&&conjunto.has(p%12))return p;
    return m;
  }
  const colores={raiz:'#ffcb54',diatonica:'#7be2c6',ajena:'#ffa493'};
  const guia=pcs.map((pc,j)=>'<span class="'+tipo(pc)+'" title="'+(j?'Grado '+(j+1):'Tónica')+'">'+nombre(pc)+'</span>').join('');
  const modelo={raiz,id:e.id,intervalos:e.s,pcs,conjunto,tipo,nombre,filas,cercana,guia,color:m=>colores[tipo(m)]};
  cacheEscalas.set(clave,modelo);
  return modelo;
}
window.LabSonido = {hz, INSTRUMENTOS, PIEZAS, PIEZA_POR_MIDI, voz, nota, golpe, clic, wav, wavDeBuffer, contexto, escalas:{notas:NOTAS, tipos:ESCALAS, crear:escalaMusical}};
})();
