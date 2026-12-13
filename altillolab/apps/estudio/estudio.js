/* Estudio de composición · AltilloLAB
   Modelo: una canción = pistas (filas) x cajones (columnas). Cada cajón dura unos compases y guarda, por pista,
   un trozo de notas (pista de teclado) o de audio (pista de voz o instrumento). Las posiciones se miden en pulsos. */
(function(){
'use strict';
const S = LabSonido, $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const {notas:NOTAS, tipos:ESCALAS} = S.escalas;
const guiaTonal = () => S.escalas.crear(proy.tonica, proy.escala);
// pulsos por compás, casillas por pulso, cifra para el MIDI y cuántas negras dura un pulso
const COMPASES = {'4/4':{pulsos:4,sub:4,cifra:[4,2],negra:1}, '3/4':{pulsos:3,sub:4,cifra:[3,2],negra:1}, '6/8':{pulsos:2,sub:3,cifra:[6,3],negra:1.5}, '12/8':{pulsos:4,sub:3,cifra:[12,3],negra:1.5}};
const PROGRAMA_GM = {piano:0, teclas:4, organo:16, colchon:89, cuerda:24, violin:40, cello:42, cuerdas:48, pizz:45, bajo:33, silbo:78};
const APPS = [
  {id:'armonia', nombre:'Armonía', url:'../armonia/index.html'},
  {id:'termograma', nombre:'Termograma', url:'../termograma/index.html'},
  {id:'atlas', nombre:'Atlas', url:'../atlas/index.html'},
  {id:'revision', nombre:'Revisión', url:'../revision/index.html'},
  {id:'coetus', nombre:'Coetus', url:'../coetus/index.html'},
  {id:'teleprompter', nombre:'Teleprompter', url:'../teleprompter/index.html'},
  {id:'biblioteca', nombre:'Biblioteca', url:'../biblioteca/index.html'},
  {id:'bitacora', nombre:'Bitácora', url:'../bitacora/index.html'},
  {id:'afinador', nombre:'Afinador'},
  {id:'ajustes', nombre:'Micro y ajustes'}
];

let proy = null, sel = {pista:null, cajon:null}, indice = [], pila = [], rehechos = [], porta = null;
let ajustes = {entrada:'', latencia:-1, latTocar:-1};
try{ Object.assign(ajustes, JSON.parse(localStorage.getItem('altillolab-estudio-ajustes') || '{}')); }catch(e){}
const guardarAjustes = () => { try{ localStorage.setItem('altillolab-estudio-ajustes', JSON.stringify(ajustes)); }catch(e){} };
const CP = () => COMPASES[proy.compas] || COMPASES['4/4'];
const pistaDe = id => proy.pistas.find(p => p.id === id);
const pistaSel = () => pistaDe(sel.pista) || proy.pistas[0] || null;
const cajonSel = () => proy.cajones.find(c => c.id === sel.cajon) || proy.cajones[0];
const largo = c => c.compases * CP().pulsos;
function inicios(){ let p = 0; return proy.cajones.map(c => { const i = p; p += largo(c); return i; }); }
const total = () => proy.cajones.reduce((a, c) => a + largo(c), 0);
function toast(t, ms){ const el = $('#toast'); el.textContent = t; el.classList.add('ver'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('ver'), ms || 2800); }
function dialogo(texto, valor){
  return new Promise(res => {
    const m = $('#modal'), inp = $('#modalIn');
    $('#modalTxt').textContent = texto; inp.hidden = valor === undefined; inp.value = valor == null ? '' : valor;
    m.classList.add('abierto'); (valor === undefined ? $('#modalSi') : inp).focus();
    const cerrar = r => { m.classList.remove('abierto'); $('#modalForm').onsubmit = null; $('#modalNo').onclick = null; res(r); };
    $('#modalForm').onsubmit = e => { e.preventDefault(); cerrar(valor === undefined ? true : inp.value); };
    $('#modalNo').onclick = () => cerrar(valor === undefined ? false : null);
  });
}

/* ---------- guardar en el navegador (IndexedDB) ---------- */
let db = null;
function abrirDB(){
  return new Promise(res => {
    try{
      const r = indexedDB.open('altillolab-estudio', 1);
      r.onupgradeneeded = () => { ['proyectos','audios','meta'].forEach(s => r.result.createObjectStore(s)); };
      r.onsuccess = () => { db = r.result; res(); }; r.onerror = () => res();
    }catch(e){ res(); }
  });
}
function idb(store, modo, fn){
  return new Promise(res => {
    if(!db) return res(undefined);
    try{ const tx = db.transaction(store, modo), req = fn(tx.objectStore(store)); tx.oncomplete = () => res(req && req.result); tx.onerror = () => res(undefined); tx.onabort = () => res(undefined); }
    catch(e){ res(undefined); }
  });
}
const limpio = () => JSON.stringify(proy, (k, v) => k[0] === '_' ? undefined : v);
function guardar(){
  clearTimeout(guardar.t);
  guardar.t = setTimeout(guardarAhora,350);
}
function guardarAhora(){
    if(!proy)return;
    clearTimeout(guardar.t);guardar.t=null;
    const i = indice.find(x => x.id === proy.id); if(i) i.nombre = proy.nombre; else indice.push({id:proy.id, nombre:proy.nombre});
    const id=proy.id,txt=limpio();
    const datos=idb('proyectos','readwrite',s=>s.put(txt,id));
    const meta=idb('meta','readwrite',s=>{s.put(indice,'indice');return s.put(id,'ultimo');});
    return Promise.all([datos,meta]).then(([a,b])=>a===id&&b==='ultimo');
}
window.addEventListener('pagehide',()=>{if(rep)parar();if(guardar.t)guardarAhora();});
function botonesDeshacer(){ $('#bDeshacer').disabled = !pila.length; $('#bRehacer').disabled = !rehechos.length; }
function marcar(){ pila.push(limpio()); if(pila.length > 60) pila.shift(); rehechos = []; botonesDeshacer(); }
function olvidarHistoria(){ pila = []; rehechos = []; botonesDeshacer(); }
function deshacer(){
  if(!pila.length) return; parar();
  rehechos.push(limpio()); proy = JSON.parse(pila.pop()); trasCambioHistoria(); toast('Deshecho');
}
function rehacer(){
  if(!rehechos.length) return; parar();
  pila.push(limpio()); proy = JSON.parse(rehechos.pop()); trasCambioHistoria(); toast('Rehecho');
}
// el proyecto es un objeto nuevo: el editor de notas tiene que volver a buscar su pista y su cajón
function trasCambioHistoria(){
  botonesDeshacer(); pintarTodo(); guardar();
  if(rollo){ const p = pistaDe(rollo.p.id), cj = proy.cajones.find(c => c.id === rollo.cj.id);
    if(p && cj){ rollo.p = p; rollo.cj = cj; rollo.sel = new Set(); rollo.acorde = null; pintarRollo(); } else { $('#rollo').classList.remove('abierto'); rollo = null; } }
}

/* ---------- canción de ejemplo ---------- */
function proyectoNuevo(conEjemplo){
  const bat = uid(), bajo = uid(), tec = uid(), voz = uid(), a = uid(), b = uid();
  const p = {id:uid(), nombre: conEjemplo ? 'Canción de ejemplo' : 'Canción sin título', tempo:96, compas:'4/4', tonica:9, escala:'menor', soloEscala:false, ajustar:false, cuadrar:1, bucle:true, clic:true,
    pistas:[
      {id:bat, nombre:'Batería', tipo:'midi', inst:'bateria', vol:.85, mudo:false, solo:false},
      {id:bajo, nombre:'Bajo', tipo:'midi', inst:'bajo', vol:.8, mudo:false, solo:false},
      {id:tec, nombre:'Teclas', tipo:'midi', inst:'teclas', vol:.75, mudo:false, solo:false},
      {id:voz, nombre:'Voz', tipo:'audio', vol:.9, mudo:false, solo:false}],
    cajones:[{id:a, nombre:'Estrofa', compases:2, clips:{}}, {id:b, nombre:'Estribillo', compases:2, clips:{}}]};
  if(conEjemplo){
    const n = (pp, d, m, v) => ({p:pp, d, m, v:v || .8}), bt = [], bj = [], tc = [];
    for(let c = 0; c < 2; c++){ const o = c * 4;
      [0, 2.5].forEach(x => bt.push(n(o + x, .25, 36))); [1, 3].forEach(x => bt.push(n(o + x, .25, 38)));
      for(let k = 0; k < 8; k++) bt.push(n(o + k * .5, .25, 42, k % 2 ? .45 : .7));
    }
    [[0,45],[1.5,45],[2.5,52],[4,41],[5.5,41],[6.5,43]].forEach(([x, m]) => bj.push(n(x, .9, m)));
    [[0,[57,60,64]],[4,[53,57,60]],[6,[55,59,62]]].forEach(([x, ms]) => ms.forEach(m => tc.push(n(x, x === 0 ? 3.5 : 1.8, m, .6))));
    p.cajones[0].clips[bat] = {notas:bt}; p.cajones[0].clips[bajo] = {notas:bj}; p.cajones[0].clips[tec] = {notas:tc};
  }
  return p;
}

/* ---------- sonido ---------- */
let ac = null, master = null; const nodos = new Map(), buffers = new Map();
function ctx(){
  if(!ac){
    const A = window.AudioContext || window.webkitAudioContext; ac = new A({latencyHint:'interactive'});
    master = ac.createGain(); master.gain.value = .9;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -8; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
  }
  if(ac.state === 'suspended') ac.resume();
  return ac;
}
function nodo(p){
  ctx(); let g = nodos.get(p.id);
  if(!g){ g = ac.createGain(); g.connect(master); nodos.set(p.id, g); }
  return g;
}
function volumenDe(p, lista){ const haySolo = lista.some(x => x.solo); return (p.mudo || (haySolo && !p.solo)) ? 0 : p.vol; }
function mezclar(){ if(!ac) return; proy.pistas.forEach(p => nodo(p).gain.setTargetAtTime(volumenDe(p, proy.pistas), ac.currentTime, .015)); }

/* programa en el tiempo todo lo que cae entre las posiciones s y e de la canción */
function programar(c, salida, s, e, tDe, vivo){
  const ini = inicios(), P = CP(), spp = 60 / proy.tempo, EPS = 1e-7;
  proy.cajones.forEach((cj, k) => {
    const a = ini[k], L = largo(cj), b = a + L; if(b <= s + EPS || a >= e - EPS) return;
    proy.pistas.forEach(p => {
      const dest = salida(p), clip = cj.clips[p.id]; if(!dest || !clip) return;
      if(p.tipo === 'midi'){
        for(const n of clip.notas){
          if(n.p >= L - EPS) continue;
          const pos = a + n.p; if(pos < s - EPS || pos >= e - EPS) continue;
          if(vivo && n._v != null && vivo.v0 + pos - s < n._v) continue;
          const vz = S.nota(c, dest, p.inst, n.m, tDe(pos), n.d * spp, n.v);
          if(vivo && vz) vivo.voces.push(vz);
        }
      }else if(clip.audio && a >= s - EPS && a < e - EPS){
        const buf = buffers.get(clip.audio); if(!buf) return;
        const src = c.createBufferSource(); src.buffer = buf; src.connect(dest);
        src.start(tDe(a), Math.max(0, clip.desde || 0), Math.max(.01, Math.min(clip.dur, L * spp)));
        if(vivo) vivo.fuentes.push(src);
      }
    });
    if(vivo && proy.clic) for(let q = Math.max(a, Math.ceil(s - EPS)); q < Math.min(b, e) - EPS; q++) S.clic(c, master, tDe(q), (q - a) % P.pulsos === 0);
  });
}

/* ---------- transporte ---------- */
let rep = null, reloj = null, cuadro = null;
const vAhora = () => rep.vIni + (ac.currentTime - rep.t0) / rep.spp;
// lo que oyes sale con retraso, así que tocas «tarde» respecto al reloj: al grabar notas se resta ese retraso
function salidaMs(){ const c = ac || ctx(); return Math.round(((c.outputLatency || 0) + (c.baseLatency || 0)) * 1000); }
function retrasoTocarMs(){ return ajustes.latTocar >= 0 ? ajustes.latTocar : salidaMs(); }
const vTocado = () => vAhora() - retrasoTocarMs() / 1000 / rep.spp;
function posCancion(v){
  if(!rep || !rep.bucle) return v;
  const [a, b] = rep.bucle, L = b - a; let r = (v - a) % L; if(r < 0) r += L; if(L - r < 1e-7) r = 0; return a + r;
}
function arrancar(grabar){
  const c = ctx(); parar(true); mezclar();
  const ini = inicios(), k = Math.max(0, proy.cajones.indexOf(cajonSel())), a = ini[k], b = a + largo(proy.cajones[k]);
  const spp = 60 / proy.tempo, cuenta = grabar ? CP().pulsos : 0;
  rep = {spp, t0:c.currentTime + .1 + cuenta * spp, vIni:a, vSig:a, bucle:proy.bucle ? [a, b] : null, fin:total(), grabando:!!grabar, voces:[], fuentes:[], pend:{}, k0:k};
  for(let i = 0; i < cuenta; i++) S.clic(c, master, rep.t0 - (cuenta - i) * spp, i === 0);
  if(grabar){
    marcar(); const p = pistaSel(); rep.pistaRec = p.id;
    if(p.tipo === 'audio'){ captura = {t0:null, trozos:[]}; rep.audio = true; }
  }
  reloj = setInterval(tic, 25); tic(); pintarCursor();
  $('#bPlay').setAttribute('aria-label','Parar'); $('#bPlay').textContent = '■'; $('#bPlay').classList.add('sonando'); $('#bRec').classList.toggle('activo', !!grabar);
}
function tic(){
  if(!rep) return;
  const h = ac.currentTime + .15, vH = rep.vIni + (h - rep.t0) / rep.spp;
  while(rep.vSig < vH - 1e-7){
    const s = posCancion(rep.vSig), limite = rep.bucle ? rep.bucle[1] : rep.fin;
    if(s >= limite - 1e-7) break;
    const seg = Math.min(vH - rep.vSig, limite - s), v0 = rep.vSig;
    programar(ac, nodo, s, s + seg, pos => rep.t0 + (v0 + pos - s - rep.vIni) * rep.spp, {v0, voces:rep.voces, fuentes:rep.fuentes});
    rep.vSig += seg;
  }
  const v = vAhora();
  if(rep.audio && rep.bucle && v >= rep.bucle[1]){ terminarAudio(rep.bucle[1]); rep.audio = false; rep.grabando = false; $('#bRec').classList.remove('activo'); }
  if(!rep.bucle && v >= rep.fin + .05) parar();
  if(rep && rep.voces.length > 400) rep.voces.splice(0, 200);
  if(rep && rep.fuentes.length > 400) rep.fuentes.splice(0,200);
}
function parar(silencio){
  if(!rep){ return; }
  clearInterval(reloj); cancelAnimationFrame(cuadro);
  const r = rep;
  if(r.grabando){
    Object.values(r.pend).forEach(g => notaFuera(g.o, g.f));
    if(r.audio) terminarAudio(Math.min(vAhora(), r.bucle ? r.bucle[1] : r.fin));
  }
  rep = null;
  proy.cajones.forEach(c => Object.values(c.clips).forEach(cl => cl && cl.notas && cl.notas.forEach(n => { delete n._v; })));
  avisarMarcos(0, false);
  r.voces.forEach(v => { try{ v.cortar(); }catch(e){} });
  r.fuentes.forEach(f => { try{ f.stop(); }catch(e){} });
  $('#bPlay').setAttribute('aria-label','Reproducir'); $('#bPlay').textContent = '▶'; $('#bPlay').classList.remove('sonando'); $('#bRec').classList.remove('activo');
  for(const el of document.querySelectorAll('.cursor-rep')) el.style.display='none';
  progreso(0,0);
  $('#posicion').textContent=cajonSel().nombre+' · 1.1';
  const oir=$('[data-r="oir"]');if(oir)oir.textContent='▶ Oír la parte';
  if(r.grabando && !silencio){ pintarTabla(); pintarHerr(); guardar(); }
}
function progreso(fraccion,segundos){
  const n=Math.max(0,Math.min(1,fraccion));
  $('#avance i').style.transform='scaleX('+n+')';
  $('#avance').setAttribute('aria-valuenow',Math.round(n*100));
  const texto=Math.floor(segundos/60)+':'+String(Math.floor(segundos%60)).padStart(2,'0');
  if($('#tiempo').textContent!==texto)$('#tiempo').textContent=texto;
  if(!rep)$('#avanceRollo i').style.transform='scaleX(0)';
}
// Las cabeceras fijas pueden cubrir el inicio de una parte al volver en bucle.
function seguir(vista,x,margen){
  const libre=vista.clientWidth-margen;
  if(libre<30)return;
  const izq=vista.scrollLeft+margen;
  if(x<izq || x>izq+libre-5)vista.scrollLeft=Math.max(0,x-margen-libre*.12);
}
function dibujarPosicion(){
  if(!rep)return;
  const real=vAhora(),v=Math.max(rep.vIni,real),s=Math.min(total(),posCancion(v));
  const ini=inicios(),P=CP();
  let k=ini.findIndex((a,i)=>s<a+largo(proy.cajones[i])-1e-7);
  if(k<0)k=ini.length-1;
  const cj=proy.cajones[k],L=largo(cj),dentro=Math.max(0,Math.min(L-1e-6,s-ini[k])),f=dentro/L;
  const [a,b]=rep.bucle||[rep.vIni,rep.fin];
  progreso((s-a)/(b-a),(s-a)*rep.spp);
  const el=document.querySelectorAll('.cab-cajones .cc')[k],cur=$('#cursorRep');
  if(el&&cur){
    const x=el.offsetLeft+f*el.offsetWidth;
    seguir($('#lienzo'),x,$('.cab-cajones .cabp').offsetWidth);
    cur.style.display='block';cur.style.transform='translate3d('+x+'px,0,0)';
  }
  if(rollo){
    const nota=$('#cursorNotas'),misma=rollo.cj.id===cj.id;
    $('#avanceRollo i').style.transform='scaleX('+(misma?f:(s-a)/(b-a))+')';
    const oir=$('[data-r="oir"]');if(oir&&oir.textContent!=='■ Parar')oir.textContent='■ Parar';
    if(nota){
      nota.style.display=misma?'block':'none';
      if(misma){
        const x=f*$('#rolloLienzo').offsetWidth;
        nota.style.transform='translate3d('+x+'px,0,0)';
        const margen=$('#rolloNombres').offsetWidth;
        seguir($('#rolloVista'),margen+x,margen);
      }
    }
  }
  const pos=real<rep.vIni&&rep.grabando?'Entras en '+Math.ceil(rep.vIni-real):cj.nombre+' · '+(Math.floor(dentro/P.pulsos)+1)+'.'+(Math.floor(dentro%P.pulsos)+1);
  if($('#posicion').textContent!==pos)$('#posicion').textContent=pos;
  avisarMarcos(s*rep.spp,real>=rep.vIni);
}
function pintarCursor(){
  if(!rep)return;
  cuadro=requestAnimationFrame(pintarCursor);
  dibujarPosicion();
}
document.addEventListener('visibilitychange',()=>{
  if(rep&&!document.hidden){cancelAnimationFrame(cuadro);pintarCursor();}
});


/* ---------- tocar en directo y grabar notas ---------- */
const sonando = {};
function setEscala(){ return guiaTonal().conjunto; }
function ajustarNota(m){ return guiaTonal().cercana(m); }
function controlesEscala(){
  const g=guiaTonal();
  $('#guiaEscala').innerHTML=$('#rGuia').innerHTML=g.guia;
  for(const id of ['#soloEscala','#rSoloEscala']) $(id).setAttribute('aria-pressed',!!proy.soloEscala);
  $('#rTonica').innerHTML=$('#tonica').innerHTML;
  $('#rEscala').innerHTML=$('#escala').innerHTML;
  $('#rTonica').value=$('#tonica').value=g.raiz;
  $('#rEscala').value=$('#escala').value=g.id;
}
function actualizarEscala(){
  controlesEscala(); pintarTeclado(); pintarTabla();
  if(rollo){ gesto=null; pintarRollo(true); }
  guardar();
}
function asegurarClip(cj, p){ if(!cj.clips[p.id] || (p.tipo === 'midi' && !cj.clips[p.id].notas)) cj.clips[p.id] = p.tipo === 'midi' ? {notas:[]} : {}; return cj.clips[p.id]; }
// f: pista forzada (los pads del canal 10 van a la batería aunque esté elegida otra pista)
function notaDentro(m, vel, f){
  const p = f ? pistaDe(f) : pistaSel(); if(!p || p.tipo !== 'midi'){ if(!notaDentro.aviso){ notaDentro.aviso = 1; toast('Elige una pista de teclado para tocar'); setTimeout(() => notaDentro.aviso = 0, 3000); } return; }
  const c = ctx(); mezclar(); const clave = (f ? f + '|' : '') + m; if(sonando[clave]) notaFuera(m, f);
  const real = p.inst === 'bateria' ? notaBateria(m) : (proy.ajustar || proy.soloEscala ? ajustarNota(m) : m);
  const vz = p.inst === 'bateria' ? (S.golpe(c, nodo(p), real, c.currentTime, vel), null) : S.voz(c, nodo(p), p.inst, real, c.currentTime, null, vel);
  sonando[clave] = {vz, real};
  if(rep && rep.grabando && !rep.audio && (rep.pistaRec === p.id || f)) rep.pend[clave] = {v:vTocado(), m:real, vel, pid:p.id, o:m, f};
  if(!rep && rollo && rollo.p.id === p.id) escribirPaso(real, vel, clave);
  document.querySelectorAll(`[data-nota="${m}"]`).forEach(x => x.classList.add('pulsada'));
}
function notaFuera(m, f){
  const clave = (f ? f + '|' : '') + m, s = sonando[clave]; if(s){ if(s.vz) s.vz.soltar(); delete sonando[clave]; }
  document.querySelectorAll(`[data-nota="${m}"]`).forEach(x => x.classList.remove('pulsada'));
  if(rollo && rollo.acorde){ rollo.acorde.dedos.delete(clave); if(!rollo.acorde.dedos.size){ rollo.paso = rollo.acorde.col + rollo.acorde.d; rollo.acorde = null; pintarRollo(); } }
  if(!rep || !rep.pend[clave]) return;
  const g = rep.pend[clave]; delete rep.pend[clave];
  let v = g.v; if(v < rep.vIni){ if(v > rep.vIni - .35) v = rep.vIni; else return; }
  const P = CP(), pos = posCancion(v), ini = inicios();
  let k = -1; for(let i = 0; i < ini.length; i++) if(pos >= ini[i] - 1e-7 && pos < ini[i] + largo(proy.cajones[i]) - 1e-7){ k = i; break; }
  if(k < 0) return;
  const cj = proy.cajones[k], L = largo(cj), p = pistaDe(g.pid); if(!p) return;
  let pp = pos - ini[k], d = Math.max(vTocado() - g.v, 1 / P.sub / 2);
  if(proy.cuadrar > 0){ const q = (proy.cuadrar === 2 && P.sub === 4) ? 2 : P.sub; pp = Math.round(pp * q) / q; if(pp >= L - 1e-7) pp = rep.bucle ? 0 : L - 1 / q; d = Math.max(1 / q, Math.round(d * q) / q); }
  if(p.inst === 'bateria') d = 1 / P.sub;
  asegurarClip(cj, p).notas.push({p:pp, d:Math.min(d, L), m:g.m, v:g.vel, _v:vAhora()});
  clearTimeout(notaFuera.t); notaFuera.t = setTimeout(() => { pintarTabla(); guardar(); }, 250);
}
// cualquier nota que llegue a una pista de batería se lleva a una de sus piezas (pads General MIDI o teclas)
const GM_BAT = {35:36,40:38,41:45,43:45,44:42,47:45,48:45,50:45,49:51,52:51,53:51,55:51,57:51,59:51,58:75,60:63,61:64,62:63,65:64,66:64,67:56,68:56,69:70,71:75,72:75,73:70,74:70,76:75,77:75,78:70,79:70,80:54,81:54};
function notaBateria(m){
  if(S.PIEZAS.some(z => z.midi === m)) return m;
  if(GM_BAT[m]) return GM_BAT[m];
  const n = S.PIEZAS.length; return S.PIEZAS[((m - 36) % n + n) % n].midi;
}
// con el editor de notas abierto y parado, cada nota que tocas se escribe en la línea amarilla y la línea avanza
function escribirPaso(m, vel, clave){
  const {p, cj, bat, filas} = rollo, P = CP(), cols = largo(cj) * P.sub, clip = asegurarClip(cj, p);
  if(!bat){ while(m > filas[0]) m -= 12; while(m < filas[filas.length - 1]) m += 12; }
  if(!rollo.acorde){ if(rollo.paso >= cols) rollo.paso = 0; marcar(); rollo.acorde = {col:rollo.paso, d:bat ? 1 : Math.min(rollo.dur, cols - rollo.paso), dedos:new Set()}; }
  const a = rollo.acorde, pp = a.col / P.sub;
  clip.notas = clip.notas.filter(n => !(n.m === m && Math.abs(n.p - pp) < 1e-6));
  clip.notas.push({p:pp, d:a.d / P.sub, m, v:Math.max(.3, vel || .8)});
  a.dedos.add(clave);
  pintarRollo(); pintarTabla(); pintarHerr(); guardar();
}

/* ---------- micro, grabación de audio y afinador ---------- */
let flujo = null, fuenteMic = null, analizador = null, captura = null, nivelPico = 0;
async function micro(){
  if(flujo) return true;
  const c = ctx();
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ toast('Este navegador no deja usar el micro aquí'); return false; }
  try{
    flujo = await navigator.mediaDevices.getUserMedia({audio:{deviceId:ajustes.entrada ? {exact:ajustes.entrada} : undefined, echoCancellation:false, noiseSuppression:false, autoGainControl:false}});
  }catch(e){
    try{ flujo = await navigator.mediaDevices.getUserMedia({audio:true}); }
    catch(e2){ toast('No hay permiso para el micro. Revisa el candado de la barra de direcciones.', 4500); return false; }
  }
  fuenteMic = c.createMediaStreamSource(flujo);
  analizador = c.createAnalyser(); analizador.fftSize = 4096; fuenteMic.connect(analizador);
  const proc = c.createScriptProcessor(4096, 1, 1), mudo = c.createGain(); mudo.gain.value = 0;
  fuenteMic.connect(proc); proc.connect(mudo); mudo.connect(c.destination);
  proc.onaudioprocess = e => {
    const d = e.inputBuffer.getChannelData(0); let pico = 0;
    for(let i = 0; i < d.length; i += 8){ const x = Math.abs(d[i]); if(x > pico) pico = x; }
    nivelPico = Math.max(pico, nivelPico * .8);
    if(captura){ if(captura.t0 == null) captura.t0 = c.currentTime - d.length / c.sampleRate; captura.trozos.push(new Float32Array(d)); }
  };
  micro.proc = proc; $('#medidor').hidden = false;
  if(!micro.reloj) micro.reloj = setInterval(() => { const i = $('#medidor i'); if(i) i.style.width = Math.min(100, nivelPico * 140) + '%'; }, 80);
  return true;
}
function apagarMicro(){ if(flujo){ flujo.getTracks().forEach(t => t.stop()); try{ fuenteMic.disconnect(); micro.proc.disconnect(); }catch(e){} flujo = null; analizador = null; $('#medidor').hidden = true; } }
function latenciaMs(){ if(ajustes.latencia >= 0) return ajustes.latencia; return Math.round(((ac && (ac.outputLatency || 0) + (ac.baseLatency || 0)) || .04) * 1000 + 25); }
function terminarAudio(vFin){
  const cap = captura; captura = null; if(!cap || cap.t0 == null || !rep) return;
  const sr = ac.sampleRate, n = cap.trozos.reduce((a, t) => a + t.length, 0), todo = new Float32Array(n); let o = 0;
  cap.trozos.forEach(t => { todo.set(t, o); o += t.length; });
  const desde = Math.round((rep.t0 - cap.t0 + latenciaMs() / 1000) * sr), dur = (vFin - rep.vIni) * rep.spp, cuantos = Math.round(dur * sr);
  if(cuantos < sr * .25){ toast('Grabación demasiado corta'); return; }
  const datos = new Float32Array(cuantos);
  for(let i = 0; i < cuantos; i++){ const j = desde + i; datos[i] = j >= 0 && j < n ? todo[j] : 0; }
  const rampa = Math.min(300, cuantos >> 2); for(let i = 0; i < rampa; i++){ datos[i] *= i / rampa; datos[cuantos - 1 - i] *= i / rampa; }
  const buf = ac.createBuffer(1, cuantos, sr); buf.getChannelData(0).set(datos);
  const id = uid(); buffers.set(id, buf); idb('audios', 'readwrite', s => s.put(S.wav([datos], sr), id));
  repartirAudio(pistaDe(rep.pistaRec), id, dur, rep.k0, !!rep.bucle);
  pintarTabla(); pintarHerr(); guardar(); toast('Grabado');
}
function repartirAudio(p, audioId, dur, k0, soloUno){
  const spp = 60 / proy.tempo; let off = 0;
  for(let k = k0; k < proy.cajones.length; k++){
    const cj = proy.cajones[k], Ls = largo(cj) * spp;
    cj.clips[p.id] = {audio:audioId, desde:off, dur:Math.min(dur - off, Ls)};
    off += Ls; if(soloUno || off >= dur - .05) break;
  }
}
function picos(clip, n){
  const buf = buffers.get(clip.audio); if(!buf) return null;
  const d = buf.getChannelData(0), a = Math.floor((clip.desde || 0) * buf.sampleRate), b = Math.min(d.length, a + Math.floor(clip.dur * buf.sampleRate)), paso = Math.max(1, Math.floor((b - a) / n)), out = [];
  for(let i = 0; i < n; i++){ let mx = 0; for(let j = a + i * paso; j < Math.min(b, a + (i + 1) * paso); j += 8){ const x = Math.abs(d[j]); if(x > mx) mx = x; } out.push(mx); }
  return out;
}
async function cargarAudios(){
  const ids = new Set(); proy.cajones.forEach(c => Object.values(c.clips).forEach(cl => cl && cl.audio && ids.add(cl.audio)));
  for(const id of ids){
    if(buffers.has(id)) continue;
    const blob = await idb('audios', 'readonly', s => s.get(id)); if(!blob) continue;
    try{ buffers.set(id, await ctx().decodeAudioData(await blob.arrayBuffer())); }catch(e){}
  }
}

/* afinador: autocorrelación sobre la señal del micro */
function tonoDe(d, sr){
  let n = d.length, rms = 0; for(let i = 0; i < n; i++) rms += d[i] * d[i]; if(Math.sqrt(rms / n) < .012) return -1;
  let r1 = 0, r2 = n - 1; const th = .2;
  for(let i = 0; i < n / 2; i++) if(Math.abs(d[i]) < th){ r1 = i; break; }
  for(let i = 1; i < n / 2; i++) if(Math.abs(d[n - i]) < th){ r2 = n - i; break; }
  d = d.slice(r1, r2); n = d.length; const c = new Float32Array(n);
  for(let i = 0; i < n; i++){ let s = 0; for(let j = 0; j < n - i; j++) s += d[j] * d[j + i]; c[i] = s; }
  let k = 0; while(k < n - 1 && c[k] > c[k + 1]) k++;
  let mx = -1, pos = -1; for(let i = k; i < n; i++) if(c[i] > mx){ mx = c[i]; pos = i; }
  if(pos <= 0) return -1;
  const x1 = c[pos - 1], x2 = c[pos], x3 = c[pos + 1] || 0, a = (x1 + x3 - 2 * x2) / 2, b = (x3 - x1) / 2;
  return sr / (a ? pos - b / (2 * a) : pos);
}
let relojAfin = null;
function afinar(){
  clearInterval(relojAfin);
  relojAfin = setInterval(() => {
    const nota = $('#afinNota'); if(!nota || !analizador || !$('#cajonera').classList.contains('abierta')){ clearInterval(relojAfin); return; }
    const d = new Float32Array(2048), tmp = new Float32Array(analizador.fftSize); analizador.getFloatTimeDomainData(tmp); d.set(tmp.subarray(0, 2048));
    const f = tonoDe(d, ac.sampleRate);
    if(f < 40 || f > 2000){ $('#afinTxt').textContent = 'Toca o canta una nota larga'; return; }
    const m = 69 + 12 * Math.log2(f / 440), r = Math.round(m), cents = Math.round((m - r) * 100);
    nota.textContent = NOTAS[((r % 12) + 12) % 12]; nota.classList.toggle('bien', Math.abs(cents) <= 5);
    $('#afinAguja').style.left = (50 + Math.max(-50, Math.min(50, cents))) + '%';
    $('#afinTxt').textContent = Math.abs(cents) <= 5 ? 'Afinada' : (cents < 0 ? `Baja: súbela un poco (${cents})` : `Alta: bájala un poco (+${cents})`);
  }, 90);
}

/* ---------- pintar ---------- */
const ancho = c => Math.max(150, c.compases * 77);
const COLORES_PISTA = ['#ff5a43', '#F5B700', '#7fc8a9', '#c79bf2', '#8fb8d0', '#f29bbd', '#c9d36a', '#f0a05a'];
const colorPista = p => p.inst === 'bateria' ? '#ede5d0' : COLORES_PISTA[Math.max(0, proy.pistas.filter(x => x.inst !== 'bateria').indexOf(p)) % COLORES_PISTA.length];
function vistaClip(p, cj){
  const clip = cj.clips[p.id]; if(!clip) return '';
  if(p.tipo === 'midi'){
    if(!clip.notas || !clip.notas.length) return '';
    const L = largo(cj), ms = clip.notas.map(n => n.m), lo = Math.min(...ms), hi = Math.max(...ms), alto = Math.max(1, hi - lo);
    const g=guiaTonal();
    return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">${clip.notas.map(n => `<rect x="${(n.p / L * 100).toFixed(2)}" y="${(31 - (n.m - lo) / alto * 26).toFixed(1)}" width="${Math.max(1.4, n.d / L * 100 - .4).toFixed(2)}" height="4" fill="${p.inst === "bateria" ? colorPista(p) : g.color(n.m)}"/>`).join('')}</svg>`;
  }
  if(!clip.audio) return '';
  const pk = picos(clip, 70); if(!pk) return '<span class="et">audio sin cargar</span>';
  const L = largo(cj) * 60 / proy.tempo, w = Math.min(100, clip.dur / L * 100), mx = Math.max(.05, ...pk);
  return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">${pk.map((v, i) => { const h = Math.max(1, v / mx * 34); return `<rect x="${(i / pk.length * w).toFixed(2)}" y="${(20 - h / 2).toFixed(1)}" width="${(w / pk.length * .7).toFixed(2)}" height="${h.toFixed(1)}" fill="${colorPista(p)}"/>`; }).join('')}</svg>`;
}
function pintarTabla(){
  const cjSel = cajonSel(), pSel = pistaSel();
  let h = `<div class="fila cab-cajones"><div class="cabp">Pistas y partes</div>` + proy.cajones.map(c => `
    <div class="cc ${c === cjSel ? 'sel' : ''}" data-cajon="${c.id}" style="width:${ancho(c)}px">
      <input value="${esc(c.nombre)}" data-nombre-cajon="${c.id}" aria-label="Nombre de la parte" maxlength="18">
      <span class="comp"><button data-comp="-1" data-cj="${c.id}" aria-label="Menos compases">−</button>${c.compases} comp.<button data-comp="1" data-cj="${c.id}" aria-label="Más compases">+</button></span>
    </div>`).join('') + `<button class="mas-cajon" id="masCajon" title="Añadir una parte" aria-label="Añadir una parte">+</button></div>`;
  h += proy.pistas.map(p => `<div class="fila ${p === pSel ? 'sel' : ''}" data-pista="${p.id}">
      <div class="cabp" data-cab="${p.id}" style="--pc:${colorPista(p)}">
        <input class="nom" value="${esc(p.nombre)}" data-nombre-pista="${p.id}" aria-label="Nombre de la pista" maxlength="24">
        ${p.tipo === 'midi' ? `<select data-inst="${p.id}" aria-label="Sonido">${S.INSTRUMENTOS.map(i => `<option value="${i.id}" ${i.id === p.inst ? 'selected' : ''}>${i.nombre}</option>`).join('')}</select>` : `<span class="tipo">Audio · micro o tarjeta</span>`}
        <div class="ctl"><input type="range" min="0" max="1" step=".01" value="${p.vol}" data-vol="${p.id}" aria-label="Volumen de ${esc(p.nombre)}">
          <button class="mini" data-mudo="${p.id}" aria-pressed="${p.mudo}" aria-label="Silenciar ${esc(p.nombre)}" title="Silenciar">M</button><button class="mini s" data-solo="${p.id}" aria-pressed="${p.solo}" aria-label="Solo ${esc(p.nombre)}" title="Solo">S</button><button class="mini" data-quitar-pista="${p.id}" title="Quitar la pista" aria-label="Quitar la pista">×</button></div>
      </div>` + proy.cajones.map(c => { const v = vistaClip(p, c); return `<button class="celda ${v ? '' : 'vacia'} ${p === pSel && c === cjSel ? 'sel' : ''}" data-celda="${p.id}|${c.id}" style="width:${ancho(c)}px" aria-label="${esc(p.nombre)}, ${esc(c.nombre)}${v ? '' : ', vacío'}">${v}</button>`; }).join('') + `</div>`).join('');
  h += `<div class="fila mas-pista"><div class="cabp"><button class="btn contorno sm" id="masMidi">+ Pista</button><button class="btn contorno sm" id="masAudio">+ Audio</button></div></div><div class="cursor-rep" id="cursorRep"></div>`;
  $('#tabla').innerHTML = h;
  if(rep) dibujarPosicion();
}
function pintarHerr(){
  const p = pistaSel(), cj = cajonSel(); if(!p){ $('#herrCajon').innerHTML = '<span class="quien">Añade una pista para empezar.</span>'; return; }
  const clip = cj.clips[p.id], lleno = clip && ((clip.notas && clip.notas.length) || clip.audio), k = proy.cajones.indexOf(cj);
  $('#herrCajon').innerHTML = `<span class="quien">${esc(p.nombre)} · ${esc(cj.nombre)}</span>
    ${p.tipo === 'midi' ? `<button class="btn sm" data-h="editar">✎ Editar notas</button>` : `<label class="btn sm" for="traerAudio">Traer un audio</label><input type="file" id="traerAudio" accept="audio/*" hidden>`}
    <button class="btn contorno sm" data-h="copiar" ${lleno ? '' : 'disabled'}>Copiar</button>
    <button class="btn contorno sm" data-h="pegar" ${porta && porta.tipo === p.tipo ? '' : 'disabled'}>Pegar</button>
    <button class="btn contorno sm" data-h="vaciar" ${lleno ? '' : 'disabled'}>Vaciar</button>
    <button class="btn contorno sm" data-h="duplicar" title="Copia esta parte entera, con todas sus pistas, justo después">Duplicar parte</button>
    <button class="btn contorno sm" data-h="izq" ${k > 0 ? '' : 'disabled'} aria-label="Mover la parte a la izquierda">←</button>
    <button class="btn contorno sm" data-h="der" ${k < proy.cajones.length - 1 ? '' : 'disabled'} aria-label="Mover la parte a la derecha">→</button>
    <button class="btn contorno sm" data-h="borrar-cajon" ${proy.cajones.length > 1 ? '' : 'disabled'}>Quitar parte</button>
    <div class="ideas">
      <span class="quien">Ideas</span>
      <select class="idea" id="ritmoAtlas" aria-label="Poner un ritmo del Atlas en esta parte"><option value="">Poner un ritmo…</option>${ritmosAtlas()}</select>
      <select class="idea" id="ruedaIdea" aria-label="Poner una rueda de acordes en esta parte"><option value="">Poner una rueda de acordes…</option>${RUEDAS.map((r, i) => `<option value="${i}">${r.n}</option>`).join('')}</select>
      <select class="idea" id="transformar" aria-label="Transformar lo que hay en esta casilla" ${p.tipo === 'midi' && lleno ? '' : 'disabled'}><option value="">Transformar…</option>${(p.inst === 'bateria' ? TRANSF.filter(t => t.bat) : TRANSF.filter(t => !t.soloBat)).map(t => `<option value="${t.id}">${t.n}</option>`).join('')}</select>
      <select class="idea" id="montar" aria-label="Montar la canción con estas partes"><option value="">Montar la canción…</option>${FORMAS.map((f, i) => `<option value="${i}">${f.n}</option>`).join('')}</select>
    </div>`;
}
function pintarTransporte(){
  $('#nombreProy').value = proy.nombre; $('#tempo').value = proy.tempo; $('#compas').value = proy.compas;
  $('#bBucle').setAttribute('aria-pressed', proy.bucle); $('#bClic').setAttribute('aria-pressed', proy.clic);
  $('#tonica').innerHTML = NOTAS.map((n, i) => `<option value="${i}" ${i === proy.tonica ? 'selected' : ''}>${n}</option>`).join('');
  $('#escala').innerHTML = ESCALAS.map(e => `<option value="${e.id}" ${e.id === proy.escala ? 'selected' : ''}>${e.nombre}</option>`).join('');
  controlesEscala();
  $('#bAjustar').setAttribute('aria-pressed', proy.ajustar); $('#cuadrar').value = proy.cuadrar;
  $('#listaProy').innerHTML = `<option value="">Abrir otra canción…</option>` + indice.filter(i => i.id !== proy.id).map(i => `<option value="${i.id}">${esc(i.nombre)}</option>`).join('');
  $('#posicion').textContent = `${cajonSel().nombre} · 1.1`;
}
let octava = 4;
const TECLAS_PC = {a:0,w:1,s:2,e:3,d:4,f:5,t:6,g:7,y:8,h:9,u:10,j:11,k:12,o:13,l:14,p:15,'ñ':16,';':16};
const TECLAS_BAT = 'asdfghjklwetyu';
function pintarTeclado(){
  const p = pistaSel(), el = $('#teclado');
  if(p && p.tipo === 'midi' && p.inst === 'bateria'){
    $('#tocarTitulo').textContent = 'Batería y percusión · ' + p.nombre;
    el.className = 'pads'; el.innerHTML = S.PIEZAS.map((z, i) => `<button class="pad" data-nota="${z.midi}">${z.nombre}<br><small>${(TECLAS_BAT[i] || '').toUpperCase()}</small></button>`).join(''); return;
  }
  $('#tocarTitulo').textContent = p && p.tipo === 'midi' ? `Teclado · ${p.nombre} · ${proy.soloEscala ? NOTAS[proy.tonica]+' · solo escala' : 'desde Do'+octava}` : 'Teclado (elige una pista de teclado para que suene)';
  const base = 12 * (octava + 1), guia = guiaTonal(), BL = [0,2,4,5,7,9,11], NG = [[1,0],[3,1],[6,3],[8,4],[10,5]], nb = 15, letra = {}; Object.keys(TECLAS_PC).forEach(k => { if(k !== ';') letra[TECLAS_PC[k]] = k.toUpperCase(); });
  let h = '';
  function tecla(s, negra, estilo=''){
    const m=base+s;
    const nombre=guia.nombre(m,true);
    h+='<button class="tecla '+(negra?'negra ':'')+guia.tipo(m)+'" data-nota="'+m+'" style="'+estilo+'" aria-label="'+nombre+'" title="'+nombre+'">'+
      (proy.soloEscala?'<b>'+guia.nombre(m)+'</b>':'')+(letra[s]||'')+'</button>';
  }
  if(proy.soloEscala){
    guia.filas(base,base+24,true).reverse().forEach(m=>tecla(m-base,false));
  }else{
    for(let k=0;k<nb;k++)tecla(Math.floor(k/7)*12+BL[k%7],false);
    for(let o=0;o<2;o++)NG.forEach(([pc,idx])=>tecla(o*12+pc,true,'left:'+((o*7+idx+1)/nb*100-2.1).toFixed(2)+'%;width:4.2%'));
  }
  el.className = 'teclado'; el.innerHTML = h;
  pintarAcordes();
}
function pintarAcordes(){
  const p = pistaSel(), el = $('#acordesPad'); if(!el) return;
  const vale = p && p.tipo === 'midi' && p.inst !== 'bateria';
  el.hidden = !vale; if(!vale) return;
  el.innerHTML = `<span class="label">Acordes de ${NOTAS[proy.tonica]} ${(ESCALAS.find(x => x.id === proy.escala) || ESCALAS[0]).nombre.toLowerCase()} · un dedo, un acorde</span><div class="acordes-fila">` +
    [0,1,2,3,4,5,6].map(g => { const a = acordeGrado(g); return `<button class="pad-acorde" data-grado="${g}"><small>${a.rom}</small><b>${a.nombre}</b><i>${g + 1}</i></button>`; }).join('') + `</div>`;
}
const acordesSonando = {};
function acordeDentro(g, clave){ if(acordesSonando[clave]) return; const p = pistaSel(); if(!p || p.tipo !== 'midi' || p.inst === 'bateria') return; const ms = p.inst === 'bajo' ? [midisAcorde(g)[0] - 12] : midisAcorde(g); acordesSonando[clave] = ms; ms.forEach(m => notaDentro(m, .75)); const b = document.querySelector(`.pad-acorde[data-grado="${g}"]`); if(b) b.classList.add('pulsada'); }
function acordeFuera(clave){ const ms = acordesSonando[clave]; if(!ms) return; delete acordesSonando[clave]; ms.forEach(m => notaFuera(m)); document.querySelectorAll('.pad-acorde.pulsada').forEach(b => b.classList.remove('pulsada')); }
function pintarTodo(){
  if(!pistaDe(sel.pista)) sel.pista = proy.pistas[0] ? proy.pistas[0].id : null;
  if(!proy.cajones.find(c => c.id === sel.cajon)) sel.cajon = proy.cajones[0].id;
  pintarTransporte(); pintarTabla(); pintarHerr(); pintarTeclado(); mezclar(); avisarFuera();
}
function elegir(pid, cid){
  const cambiaPista = pid && pid !== sel.pista; if(pid) sel.pista = pid; if(cid) sel.cajon = cid;
  document.querySelectorAll('.fila[data-pista]').forEach(f => f.classList.toggle('sel', f.dataset.pista === sel.pista));
  document.querySelectorAll('.cc').forEach(f => f.classList.toggle('sel', f.dataset.cajon === sel.cajon));
  document.querySelectorAll('.celda').forEach(f => f.classList.toggle('sel', f.dataset.celda === sel.pista + '|' + sel.cajon));
  pintarHerr(); if(cambiaPista) pintarTeclado(); avisarFuera();
  if(!rep) $('#posicion').textContent = `${cajonSel().nombre} · 1.1`;
}

/* ---------- editor de notas ---------- */
let rollo = null;
function abrirRollo(){
  const p = pistaSel(), cj = cajonSel(); if(!p || p.tipo !== 'midi') return;
  const bat = p.inst === 'bateria';
  rollo = {p, cj, bat, paso:0, acorde:null, sel:new Set(), rej:1, dur:bat ? 1 : 2, filas: bat ? S.PIEZAS.map(z => z.midi) : [], FH: bat ? 26 : 22, CW:26};
  $('#rolloTitulo').textContent = `${p.nombre} · ${cj.nombre}`;
  $('#rTonalidad').hidden=bat;
  $('#rolloMandos').innerHTML = `
    ${bat ? '' : `<select id="rDur" aria-label="Duración de la nota nueva"><option value="1">1 casilla</option><option value="2" selected>2 casillas</option><option value="4">4 casillas</option><option value="8">8 casillas</option><option value="16">16 casillas</option></select>`}
    <button class="btn sm" data-r="oir">▶ Oír la parte</button>
    <select id="rRej" aria-label="Rejilla para cuadrar"><option value="1" selected>Cuadrar a la casilla</option><option value="2">Cuadrar a corcheas</option><option value="4">Cuadrar a negras</option></select>
    <button class="btn contorno sm" data-r="cuadrar" title="Cuadra las notas elegidas (o todas si no hay ninguna elegida)">Cuadrar</button>
    ${bat ? '' : `<button class="btn contorno sm" data-r="tono">A la tonalidad</button><button class="btn contorno sm" data-r="oct-1">Octava −</button><button class="btn contorno sm" data-r="oct1">Octava +</button>`}
    <button class="btn contorno sm" data-r="silencio" title="Deja un hueco y avanza la línea amarilla">Silencio →</button>
    <button class="btn contorno sm" data-r="inicio" title="Lleva la línea amarilla al principio">⇤ Al principio</button>
    <button class="btn contorno sm" data-r="vaciar">Vaciar</button>`;
  $('#rollo').classList.add('abierto'); pintarRollo(true);
}
function pintarRollo(centrar){
  const {p, cj, bat, FH, CW} = rollo, P = CP(), cols = largo(cj) * P.sub, g = guiaTonal(), clip = asegurarClip(cj, p);
  if(!bat){
    let min=36, max=84, ocultas=0;
    for(const n of clip.notas){
      if(proy.soloEscala && !g.conjunto.has(n.m%12)){ ocultas++; rollo.sel.delete(n); continue; }
      min=Math.min(min,n.m); max=Math.max(max,n.m);
    }
    rollo.filas=g.filas(min,max,proy.soloEscala);
    $('#rOcultas').textContent=ocultas?(ocultas===1?'1 nota oculta · sigue sonando':ocultas+' notas ocultas · siguen sonando'):'';
    const tono=$('#rolloMandos [data-r="tono"]');
    if(tono)tono.hidden=!!proy.soloEscala;
  }
  const {filas}=rollo;
  const vista = $('#rolloVista'); vista.style.setProperty('--fh', FH + 'px');
  $('#rolloNombres').innerHTML = filas.map(m => bat ? `<div data-fila-m="${m}">${S.PIEZAS.find(z => z.midi === m).nombre}</div>` : '<div data-fila-m="'+m+'" class="'+g.tipo(m)+'">'+g.nombre(m,true)+'</div>').join('');
  const li = $('#rolloLienzo'); li.style.width = cols * CW + 'px'; li.style.height = filas.length * FH + 'px';
  li.style.backgroundImage = `linear-gradient(90deg,rgba(237,229,208,.42) 1.5px,transparent 1.5px),linear-gradient(90deg,rgba(237,229,208,.18) 1px,transparent 1px),linear-gradient(90deg,rgba(237,229,208,.06) 1px,transparent 1px),linear-gradient(rgba(237,229,208,.06) 1px,transparent 1px)`;
  li.style.backgroundSize = `${CW * P.sub * P.pulsos}px 100%,${CW * P.sub}px 100%,${CW}px 100%,100% ${FH}px`;
  let h = '';
  if(!bat) filas.forEach((m,i)=>{ h+='<div class="banda '+g.tipo(m)+'" style="top:'+i*FH+'px"></div>'; });
  clip.notas.forEach((n, i) => { const f = filas.indexOf(n.m); if(f < 0) return; h += `<div class="nota${bat ? "" : " "+g.tipo(n.m)}${rollo.sel.has(n) ? ' sel' : ''}" title="${bat ? '' : g.nombre(n.m,true)}" data-i="${i}" style="left:${n.p * P.sub * CW}px;top:${f * FH + 1}px;width:${Math.max(6, n.d * P.sub * CW - 1)}px"></div>`; });
  h += `<div class="paso" style="left:${Math.min(rollo.paso, cols) * CW}px" title="Aquí se escribe la próxima nota que toques"></div>`;
  li.innerHTML = h+'<div class="cursor-rep" id="cursorNotas"></div>';
  if(centrar && !bat){
    const ms=clip.notas.filter(n=>filas.includes(n.m)).map(n=>n.m);
    const medio=ms.length?(Math.min(...ms)+Math.max(...ms))/2:60+g.raiz;
    const centro=filas.reduce((a,m)=>Math.abs(m-medio)<Math.abs(a-medio)?m:a);
    vista.scrollTop=Math.max(0,filas.indexOf(centro)*FH-vista.clientHeight/2);
  }
}
// ratón: clic en hueco = nota nueva; clic en nota = elegirla (Mayús o Ctrl suma); arrastrar en hueco = recuadro;
// arrastrar una nota = mover las elegidas; arrastrar su borde derecho = alargarlas; doble clic = borrar
let gesto = null;
function puntoRollo(e){ const r = $('#rolloLienzo').getBoundingClientRect(); return {x:e.clientX - r.left, y:e.clientY - r.top}; }
function ponerNota(x, y){
  const {p, cj, filas, FH, CW, bat} = rollo, P = CP(), clip = asegurarClip(cj, p), col = Math.floor(x / CW), f = Math.floor(y / FH);
  if(f < 0 || f >= filas.length || col < 0 || col >= largo(cj) * P.sub) return;
  marcar();
  const m = filas[f], d = Math.min(rollo.dur, largo(cj) * P.sub - col) / P.sub, n = {p:col / P.sub, d:bat ? 1 / P.sub : d, m, v:.8};
  clip.notas.push(n); rollo.sel = new Set([n]);
  rollo.paso = col + (bat ? 1 : Math.round(d * P.sub));
  const c = ctx(); mezclar(); S.nota(c, nodo(p), p.inst, m, c.currentTime, .35, .8);
  pintarRollo(); pintarTabla(); pintarHerr(); guardar();
}
function bajaRollo(e){
  if(!rollo || e.button > 0) return;
  const {p, cj} = rollo, clip = asegurarClip(cj, p), el = e.target.closest('.nota'), pt = puntoRollo(e), li = $('#rolloLienzo');
  if(el){
    e.preventDefault();
    const n = clip.notas[+el.dataset.i]; if(!n) return;
    if(e.shiftKey || e.ctrlKey || e.metaKey){ rollo.sel.has(n) ? rollo.sel.delete(n) : rollo.sel.add(n); pintarRollo(); return; }
    const r = el.getBoundingClientRect(), borde = !rollo.bat && e.clientX > r.right - 8;
    if(!rollo.sel.has(n)){ rollo.sel = new Set([n]); pintarRollo(); }
    gesto = {tipo:borde ? 'largo' : 'mover', x0:pt.x, y0:pt.y, n, dc:0, df:0, movido:false};
    const c = ctx(); mezclar(); S.nota(c, nodo(p), p.inst, n.m, c.currentTime, .25, .7);
  } else if(e.pointerType === 'touch') { gesto = {tipo:'toque', x0:pt.x, y0:pt.y}; return; }
  else { e.preventDefault(); gesto = {tipo:'caja', x0:pt.x, y0:pt.y, mas:e.shiftKey || e.ctrlKey || e.metaKey, movido:false, dentro:new Set()}; }
  try{ li.setPointerCapture(e.pointerId); }catch(er){}
}
function mueveRollo(e){
  if(!gesto || gesto.tipo === 'toque') return;
  const pt = puntoRollo(e), dx = pt.x - gesto.x0, dy = pt.y - gesto.y0, {CW, FH, filas, cj, p} = rollo, li = $('#rolloLienzo');
  if(!gesto.movido && Math.hypot(dx, dy) < 4) return; gesto.movido = true;
  const clip = asegurarClip(cj, p);
  if(gesto.tipo === 'caja'){
    let caja = li.querySelector('.caja'); if(!caja){ caja = document.createElement('div'); caja.className = 'caja'; li.appendChild(caja); }
    const x1 = Math.min(gesto.x0, pt.x), x2 = Math.max(gesto.x0, pt.x), y1 = Math.min(gesto.y0, pt.y), y2 = Math.max(gesto.y0, pt.y), P = CP();
    Object.assign(caja.style, {left:x1 + 'px', top:y1 + 'px', width:(x2 - x1) + 'px', height:(y2 - y1) + 'px'});
    gesto.dentro = new Set();
    li.querySelectorAll('.nota').forEach(el => { const n = clip.notas[+el.dataset.i], f = filas.indexOf(n.m), nx1 = n.p * P.sub * CW, nx2 = nx1 + Math.max(6, n.d * P.sub * CW), ny1 = f * FH, ny2 = ny1 + FH;
      const den = nx2 > x1 && nx1 < x2 && ny2 > y1 && ny1 < y2; if(den) gesto.dentro.add(n); el.classList.toggle('sel', den || (gesto.mas && rollo.sel.has(n))); });
    return;
  }
  gesto.dc = Math.round(dx / CW); gesto.df = gesto.tipo === 'mover' ? Math.round(dy / FH) : 0;
  li.querySelectorAll('.nota.sel').forEach(el => {
    if(gesto.tipo === 'mover') el.style.transform = `translate(${gesto.dc * CW}px,${gesto.df * FH}px)`;
    else { const n = clip.notas[+el.dataset.i]; el.style.width = Math.max(6, (n.d * CP().sub + gesto.dc) * CW - 1) + 'px'; }
  });
}
function sueltaRollo(e){
  if(!gesto || !rollo) return; const g = gesto; gesto = null;
  const {cj, p, filas} = rollo, P = CP(), clip = asegurarClip(cj, p), L = largo(cj), un = 1 / P.sub;
  if(g.tipo === 'toque'){ const pt = puntoRollo(e); if(Math.hypot(pt.x - g.x0, pt.y - g.y0) < 8) ponerNota(g.x0, g.y0); return; }
  if(g.tipo === 'caja'){
    if(!g.movido){ if(rollo.sel.size && !g.mas){ rollo.sel = new Set(); pintarRollo(); } else ponerNota(g.x0, g.y0); return; }
    rollo.sel = g.mas ? new Set([...rollo.sel, ...g.dentro]) : g.dentro; pintarRollo(); return;
  }
  if(!g.movido || (!g.dc && !g.df)){ pintarRollo(); return; }
  const elegidas = [...rollo.sel];
  marcar();
  if(g.tipo === 'mover'){
    let dc = g.dc * un; const pMin = Math.min(...elegidas.map(n => n.p)), pMax = Math.max(...elegidas.map(n => n.p));
    dc = Math.max(-pMin, Math.min(L - un - pMax, dc));
    const fs = elegidas.map(n => filas.indexOf(n.m)); let df = g.df; df = Math.max(-Math.min(...fs), Math.min(filas.length - 1 - Math.max(...fs), df));
    elegidas.forEach((n, i) => { n.p = Math.round((n.p + dc) * 1e6) / 1e6; n.d = Math.min(n.d, L - n.p); n.m = filas[fs[i] + df]; });
    if(df){ const c = ctx(); mezclar(); S.nota(c, nodo(p), p.inst, elegidas[0].m, c.currentTime, .25, .7); }
  } else elegidas.forEach(n => { n.d = Math.max(un, Math.min(L - n.p, n.d + g.dc * un)); });
  pintarRollo(); pintarTabla(); pintarHerr(); guardar();
}
function borrarElegidas(){
  if(!rollo || !rollo.sel.size) return; const clip = asegurarClip(rollo.cj, rollo.p);
  marcar(); clip.notas = clip.notas.filter(n => !rollo.sel.has(n)); rollo.sel = new Set();
  pintarRollo(); pintarTabla(); pintarHerr(); guardar();
}
// flechas: mover las elegidas una casilla o un semitono (Mayús + arriba/abajo: una octava)
function flechaRollo(k, mayus){
  if(!rollo || !rollo.sel.size) return false;
  const P = CP(), L = largo(rollo.cj), un = 1 / P.sub, el = [...rollo.sel], {filas, bat} = rollo;
  if(k === 'arrowleft' || k === 'arrowright'){ const d = k === 'arrowright' ? un : -un; if(el.some(n => n.p + d < -1e-7 || n.p + d > L - un + 1e-7)) return true; marcar(); el.forEach(n => n.p = Math.round((n.p + d) * 1e6) / 1e6); }
  else { const paso = (k === 'arrowup' ? -1 : 1) * (bat ? 1 : (mayus ? (proy.soloEscala ? setEscala().size : 12) : 1)), fs = el.map(n => filas.indexOf(n.m)); if(fs.some(f => f + paso < 0 || f + paso >= filas.length)) return true; marcar(); el.forEach((n, i) => n.m = filas[fs[i] + paso]); const c = ctx(); mezclar(); S.nota(c, nodo(rollo.p), rollo.p.inst, el[0].m, c.currentTime, .25, .7); }
  pintarRollo(); pintarTabla(); pintarHerr(); guardar(); return true;
}
function accionRollo(a){
  const {p, cj} = rollo, P = CP(), clip = asegurarClip(cj, p), L = largo(cj);
  if(a === 'inicio' || a === 'silencio'){ rollo.acorde = null; rollo.paso = a === 'inicio' ? 0 : (rollo.paso + (rollo.bat ? 1 : rollo.dur)) % (L * P.sub); pintarRollo(); return; }
  if(a === 'oir'){ if(rep) parar(); else { const b = proy.bucle; proy.bucle = true; arrancar(false); proy.bucle = b; } return; }
  marcar();
  const oculta=n=>!rollo.bat && proy.soloEscala && !rollo.filas.includes(n.m);
  const cuales=clip.notas.filter(n=>!oculta(n)&&(!rollo.sel.size||rollo.sel.has(n)));
  if(a === 'cuadrar'){
    const un = 1 / P.sub, rej = rollo.bat ? un * Math.min(rollo.rej, P.sub) : Math.min(1, un * rollo.rej);
    let movidas = 0;
    cuales.forEach(n => { const np = Math.min(L - rej, Math.max(0, Math.round(n.p / rej) * rej)), nd = Math.max(un, Math.round(n.d / un) * un);
      if(Math.abs(np - n.p) > 1e-6 || Math.abs(nd - n.d) > 1e-6) movidas++; n.p = Math.round(np * 1e6) / 1e6; n.d = Math.min(nd, L - n.p); });
    const vistas = new Set(); clip.notas = clip.notas.filter(n => { if(oculta(n))return true; const k = n.m + '@' + n.p; if(vistas.has(k)) return false; vistas.add(k); return true; });
    toast(movidas ? `Cuadradas ${movidas} nota${movidas > 1 ? 's' : ''}` : 'Ya estaban cuadradas');
  }
  if(a === 'tono') cuales.forEach(n => n.m = ajustarNota(n.m));
  if(a === 'oct-1' || a === 'oct1') cuales.forEach(n => {const m=n.m+(a==='oct1'?12:-12); if(m>=0&&m<=127)n.m=m;});
  if(a === 'vaciar'){ clip.notas = clip.notas.filter(oculta); rollo.sel = new Set(); }
  pintarRollo(a !== 'cuadrar'); pintarTabla(); pintarHerr(); guardar();
}

/* ---------- pegar lo que viene del Atlas o del Termograma ---------- */
const BAJO_INT = {'1':0,'m':3,'3':4,'5':7,'6':9,'7':10,'8':12};
let seleccionEnvio=location.hash.slice(1),importando=false;
function leerFuera(){
  const envios=LabEnvios.pendientes();
  return envios.find(x=>x.clave===seleccionEnvio)||envios[0];
}
function avisarFuera(enfocar){
  if(!proy||importando)return;
  const el=$('#avisoFuera'),envios=LabEnvios.pendientes(),x=leerFuera();
  el.hidden=!x;
  if(!x){el.replaceChildren();return;}
  seleccionEnvio=x.clave;
  const opciones=envios.map(e=>'<option value="'+esc(e.clave)+'" '+(e.clave===x.clave?'selected':'')+'>'+esc(e.origen)+' · '+esc(LabEnvios.resumen(e))+'</option>').join('');
  const partes=proy.cajones.map(c=>'<option value="'+esc(c.id)+'" '+(c===cajonSel()?'selected':'')+'>'+esc(c.nombre)+'</option>').join('');
  const detalle=x.tipo==='patron'?'El ritmo se repite en esta parte. Si ya hay música, conserva el tempo de la canción.':
    x.tipo==='acordes'?'Un acorde por compás. Elige una pista de cuerdas vacía si quieres que los toque.':
    x.tipo==='voz'?'El audio irá en una pista de audio nueva.':'Cada instrumento tendrá su pista. Las notas conservarán su posición en segundos.';
  el.innerHTML='<div><b>Ideas recibidas ('+envios.length+')</b><p>'+esc(x.origen)+' · '+esc(LabEnvios.resumen(x))+'</p></div>'+
    (envios.length>1?'<label>Elegir idea<select class="txt" id="ideaRecibida">'+opciones+'</select></label>':'')+
    '<label>Parte de «'+esc(proy.nombre)+'»<select class="txt" id="parteDestino">'+partes+'<option value="nueva">+ Parte nueva al final</option></select></label>'+
    '<div class="botones"><button class="btn" id="pegarFuera">Añadir a la canción</button><button class="btn contorno" id="cancionVacia">Crear canción vacía</button><button class="btn contorno" id="tirarFuera">Descartar envío</button></div>'+
    '<p>'+detalle+' Se respetan las pistas ocupadas. Puedes deshacer.</p>';
  if(enfocar===true){el.focus({preventScroll:true});el.scrollIntoView({block:'center'});}
}
const melodica=p=>p.tipo==='midi'&&p.inst!=='bateria'&&p.inst!=='bajo';
const ocupado=(cj,p)=>!!(cj.clips[p.id]?.audio||cj.clips[p.id]?.notas?.length);
function parteNueva(nombre,compases,pos=proy.cajones.length){
  const c={nombre,compases,id:uid(),clips:{}};
  proy.cajones.splice(pos,0,c);return c;
}
function ampliarDesde(k,segundos){
  let falta=segundos*proy.tempo/60-proy.cajones.slice(k).reduce((s,c)=>s+largo(c),0);
  while(falta>1e-6){
    const c=parteNueva('Parte '+(proy.cajones.length+1),Math.min(32,Math.ceil(falta/CP().pulsos)));
    falta-=largo(c);
  }
  if(segundos>largo(proy.cajones[k])*60/proy.tempo)proy.bucle=false;
}
function notasRecibidas(x,k){
  // Solo adoptar la guía de Cine al importar en una canción vacía.
  if(x.origen==='Cine' && ESCALAS.some(e=>e.id===x.escala) && Number.isInteger(x.tonica) && x.tonica>=0 && x.tonica<12 &&
    proy.cajones.every(c=>Object.values(c.clips).every(a=>!a?.notas?.length&&!a?.audio))){
    proy.tonica=x.tonica; proy.escala=x.escala;
    if(Number.isInteger(x.tempo)&&x.tempo>=40&&x.tempo<=240)proy.tempo=x.tempo;
  }
  const r=proy.tempo/60;
  ampliarDesde(k,x.notas.reduce((m,n)=>Math.max(m,n.t+n.d),0));
  const pistas=new Map(),ini=inicios();
  for(const n of x.notas){
    const ins=S.INSTRUMENTOS.find(i=>i.id===n.inst)||S.INSTRUMENTOS[0];
    if(!pistas.has(ins.id))pistas.set(ins.id,pistaCon(()=>false,{nombre:ins.nombre,inst:ins.id}));
    const p=pistas.get(ins.id),pos=ini[k]+n.t*r;
    let j=k;while(j+1<ini.length&&ini[j+1]<=pos+1e-7)j++;
    asegurarClip(proy.cajones[j],p).notas.push({m:n.m,p:Math.max(0,pos-ini[j]),d:n.d*r,v:.78});
  }
  sel.pista=pistas.values().next().value.id;
}
async function importarIdea(b){
  const x=leerFuera();if(!x||importando)return;
  if(rep?.grabando){toast('Termina la grabación primero.');return;}
  const destino=$('#parteDestino').value,proyecto=proy;
  let audioId;
  importando=true; b.disabled=true;
  try{
    parar();
    if(x.tipo==='voz'){
      const blob=await LabEnvios.datos(x.fichero);
      const buffer=await ctx().decodeAudioData(await blob.arrayBuffer());
      audioId=uid();
      if(!await idb('audios','readwrite',s=>s.put(blob,audioId)))throw Error();
      buffers.set(audioId,buffer);
    }
    if(proyecto!==proy||!LabEnvios.pendientes().some(e=>e.clave===x.clave))throw Error();
    const anterior=proy.cajones.find(c=>c.id===destino);
    if(!anterior&&destino!=='nueva')throw Error();
    marcar();
    const cj=anterior||parteNueva(x.origen, x.tipo==='acordes'?Math.min(32,x.acordes.length):2);
    sel.cajon=cj.id; const k=proy.cajones.indexOf(cj);
    if(audioId){
      const dur=buffers.get(audioId).duration;
      ampliarDesde(k,dur);
      const p=pistaCon(()=>false,{tipo:'audio',nombre:String(x.titulo||'Voz').slice(0,24)});
      sel.pista=p.id;repartirAudio(p,audioId,dur,k,false);
    }else if(x.tipo==='notas')notasRecibidas(x,k);
    else pegarFuera(x,true);
    const guardado=guardarAhora();pintarTodo();
    if(db&&!(await guardado)){
      toast('La idea está en la canción, pero no se ha guardado. Conservamos el envío. Descarga el proyecto.',6500);
      return;
    }
    if(!db){
      toast('Añadido solo en memoria. Descarga el proyecto para conservarlo antes de salir.',6000);
      return;
    }
    LabEnvios.quitar(x);
    const el=$('.fila.sel .celda.sel');
    el?.scrollIntoView({block:'center',inline:'center'});
    if(el)seguir($('#lienzo'),el.offsetLeft,$('.cab-cajones .cabp').offsetWidth);
    toast('Añadido en '+cj.nombre+' · '+pistaSel().nombre+'. Pulsa reproducir para escucharlo.',4800);
  }catch{toast('No se pudo completar el envío. Revisa el archivo y el espacio disponible.',5000);}
  finally{importando=false;b.disabled=false;avisarFuera();}
}

function pistaCon(cond, crear){ let p = proy.pistas.find(cond); if(!p){ p = Object.assign({id:uid(), tipo:'midi', vol:.8, mudo:false, solo:false}, crear); proy.pistas.push(p); } return p; }
function pegarFuera(x,externo=false){
  if(!x)return;
  if(!externo){parar();marcar();}
  const cj = cajonSel(), P = CP(), menor = !['mayor','mixolidia','lidia','pmay','fdom'].includes(proy.escala);
  const vacio = proy.cajones.every(c => Object.values(c.clips).every(cl => !cl || (!cl.audio && !(cl.notas && cl.notas.length))));
  if(x.tipo === 'patron'){
    if(vacio){ if(/^3\/4/.test(x.compas)) proy.compas = '3/4'; else if(/^6\/8/.test(x.compas)) proy.compas = '6/8'; else if(x.div === 3) proy.compas = '12/8'; else proy.compas = '4/4'; proy.tempo = x.bpm; }
    const L = largo(cj), paso = 1 / x.div, ciclo = x.pasos * paso, bajoRaiz = (proy.tonica <= 7 ? 36 : 24) + proy.tonica;
    const bat = [], bajo = [], aco = [];
    for(let o = 0; o < L - 1e-7; o += ciclo) x.filas.forEach(([ins, pat]) => [...pat].forEach((ch, i) => {
      const pp = o + i * paso; if(ch === '.' || pp >= L - 1e-7) return;
      if(ins === 'bajo') bajo.push({p:pp, d:paso * 1.6, m:bajoRaiz + (ch === 'm' || ch === '3' ? (menor ? 3 : 4) : (BAJO_INT[ch] || 0)), v:.85});
      else if(ins === 'acorde') [0, menor ? 3 : 4, 7].forEach(iv => aco.push({p:pp, d:paso, m:48 + proy.tonica + iv, v:.6}));
      else { const z = S.PIEZAS.find(q => q.id === ins); if(z) bat.push({p:pp, d:paso, m:z.midi, v:ch === 'X' ? 1 : ch === 'o' ? .3 : .7}); }
    }));
    const colocar=(cond,params,notas)=>{
      if(!notas.length)return;
      const p=pistaCon(q=>cond(q)&&(!externo||!ocupado(cj,q)),params);
      cj.clips[p.id]={notas};
      if(externo)sel.pista=p.id;
    };
    colocar(p=>p.inst==='bateria',{nombre:'Batería',inst:'bateria'},bat);
    colocar(p=>p.inst==='bajo',{nombre:'Bajo',inst:'bajo'},bajo);
    colocar(melodica,{nombre:'Acordes',inst:'cuerda'},aco);
    const cuadra = x.div === 1 || x.div === CP().sub || (x.div === 2 && CP().sub === 4);
    toast(`Pegado «${x.estilo}» en ${cj.nombre}${cuadra ? '' : '. Ojo: este patrón va en otro compás que tu canción y puede sonar cojo.'}`, 4200);
  }else{
    const sp=pistaSel();
    const p=sp&&melodica(sp)&&!ocupado(cj,sp)?sp:pistaCon(q=>melodica(q)&&!ocupado(cj,q),{nombre:'Acordes',inst:'teclas'});
    sel.pista=p.id;
    if(x.acordes.length>32)proy.bucle=false;
    for(let i=0;i<x.acordes.length;i+=32){
      const parte=i?parteNueva('Acordes '+(i/32+1),1,proy.cajones.indexOf(cj)+i/32):cj;
      const grupo=x.acordes.slice(i,i+32);
      parte.compases=Math.max(parte.compases,grupo.length);
      parte.clips[p.id]={notas:grupo.flatMap((a,k)=>a.notas.map(m=>({p:k*P.pulsos,d:P.pulsos*.95,m,v:.65})))};
    }
    toast('Acordes añadidos a '+p.nombre+' · '+cj.nombre);
  }
  if(!externo){pintarTodo();guardar();}
}

function ritmosAtlas(){
  const E = window.ATLAS_ESTILOS, F = window.ATLAS_FAMILIAS; if(!E || !F) return '';
  return F.map(f => `<optgroup label="${esc(f.nombre)}">${E.filter(e => e.familia === f.id).map(e => `<option value="${e.id}">${esc(e.nombre)} · ${esc(e.compas)}</option>`).join('')}</optgroup>`).join('');
}
function ponerRitmo(id){
  const e = (window.ATLAS_ESTILOS || []).find(x => x.id === id); if(!e) return;
  pegarFuera({tipo:'patron', origen:'Atlas', estilo:e.nombre, bpm:e.toca, pasos:e.pasos, div:e.div, tono:e.tono, compas:e.compas, filas:e.filas.map(f => [f[0], f[1]])});
}
// grados de la escala elegida (apilando terceras); con escalas de 5 o 6 notas se usa su madre mayor o menor
function escalaDeAcordes(){
  const e = ESCALAS.find(x => x.id === proy.escala) || ESCALAS[0];
  if(e.s.length === 7) return e.s;
  return ESCALAS.find(x => x.id === (e.id === 'pmay' ? 'mayor' : 'menor')).s;
}
function acordeGrado(g, siete){
  const sc = escalaDeAcordes(), nota = k => sc[(g + k) % 7] + (g + k >= 7 ? 12 : 0), r = nota(0);
  const ints = (siete ? [0, 2, 4, 6] : [0, 2, 4]).map(k => nota(k) - r), t = ints[1], q = ints[2];
  const suf = t === 4 && q === 7 ? '' : t === 3 && q === 7 ? 'm' : t === 3 && q === 6 ? 'dim' : t === 4 && q === 8 ? 'aum' : '?';
  let rom = ['I','II','III','IV','V','VI','VII'][g]; if(suf === 'm' || suf === 'dim') rom = rom.toLowerCase(); if(suf === 'dim') rom += '°'; if(suf === 'aum') rom += '+';
  const dif = r - [0,2,4,5,7,9,11][g]; rom = (dif < 0 ? '♭' : dif > 0 ? '♯' : '') + rom;
  return {r, ints, nombre:guiaTonal().nombre(proy.tonica+r) + (suf ? ' ' + suf : ''), rom};
}
function midisAcorde(g){ const a = acordeGrado(g), base = 12 * octava + proy.tonica + a.r, b = base > 12 * octava + 9 ? base - 12 : base; return a.ints.map(i => b + i); }
const RUEDAS = [
  {n:'Ida y vuelta (I – IV)', g:[0,3]}, {n:'La de toda la vida (I – IV – V – I)', g:[0,3,4,0]}, {n:'La del pop (I – V – vi – IV)', g:[0,4,5,3]},
  {n:'La rueda (I – vi – ii – V)', g:[0,5,1,4]}, {n:'Empieza triste (vi – IV – I – V)', g:[5,3,0,4]}, {n:'Bajando (I – VII – VI – V)', g:[0,6,5,4]},
  {n:'Dos acordes y aguanta (I – VII)', g:[0,6]}, {n:'Sorpréndeme', g:null}
];
function ponerRueda(i){
  parar();
  const r = RUEDAS[i]; if(!r) return;
  const g = r.g || [0, ...Array.from({length:3}, () => Math.floor(Math.random() * 7))];
  const P = CP(), sp = pistaSel(), cj = cajonSel();
  marcar();
  const p = sp && sp.tipo === 'midi' && sp.inst !== 'bateria' && sp.inst !== 'bajo' ? sp : pistaCon(q => q.tipo === 'midi' && q.inst !== 'bateria' && q.inst !== 'bajo', {nombre:'Acordes', inst:'teclas'});
  cj.compases = Math.max(cj.compases, g.length);
  const notas = []; for(let c = 0; c < cj.compases; c++) midisAcorde(g[c % g.length]).forEach(m => notas.push({p:c * P.pulsos, d:P.pulsos * .95, m, v:.65}));
  cj.clips[p.id] = {notas};
  const bj = proy.pistas.find(q => q.inst === 'bajo');
  if(bj && !(cj.clips[bj.id] && cj.clips[bj.id].notas && cj.clips[bj.id].notas.length)){ const nb = []; for(let c = 0; c < cj.compases; c++){ let m = 36 + ((proy.tonica + acordeGrado(g[c % g.length]).r) % 12); if(m > 43) m -= 12; nb.push({p:c * P.pulsos, d:P.pulsos * .9, m, v:.85}); } cj.clips[bj.id] = {notas:nb}; }
  sel.pista = p.id; pintarTodo(); guardar();
  toast('Rueda puesta en ' + p.nombre + ': ' + g.map(x => acordeGrado(x).nombre).join(' – '), 4200);
}
const TRANSF = [
  {id:'reves', n:'Al revés (de atrás adelante)', bat:true}, {id:'espejo', n:'En espejo (lo que sube, baja)'},
  {id:'sube', n:'Un escalón arriba en la escala'}, {id:'baja', n:'Un escalón abajo en la escala'},
  {id:'variar', n:'Una variación (cambia unas pocas)', bat:true}, {id:'aligerar', n:'Aligerar (quita un tercio)', bat:true},
  {id:'redoble', n:'Redoble al final', bat:true, soloBat:true}
];
function transformar(id){
  const p = pistaSel(), cj = cajonSel(), clip = p && cj.clips[p.id]; if(!p || p.tipo !== 'midi' || !clip || !clip.notas || !clip.notas.length) return;
  marcar();
  const L = largo(cj), P = CP(), un = 1 / P.sub, bat = p.inst === 'bateria';
  const sc = [...setEscala()].sort((a, b) => a - b);
  const escalon = (m, k) => { const a = ajustarNota(m), pc = ((a % 12) + 12) % 12, i = sc.indexOf(pc); if(i < 0) return m + k; const j = i + k, oct = Math.floor(j / sc.length); return a - pc + sc[((j % sc.length) + sc.length) % sc.length] + oct * 12; };
  let ns = clip.notas;
  if(id === 'reves') ns.forEach(n => { n.p = Math.max(0, Math.round((L - n.p - (bat ? un : n.d)) * 1e6) / 1e6); });
  if(id === 'espejo'){ const eje = ajustarNota(ns.slice().sort((a, b) => a.p - b.p)[0].m), gr = m => { let k = 0, x = eje; const a = ajustarNota(m); while(x < a && k < 60){ x = escalon(x, 1); k++; } while(x > a && k > -60){ x = escalon(x, -1); k--; } return k; }; ns.forEach(n => { n.m = Math.max(24, Math.min(96, escalon(eje, -gr(n.m)))); }); }
  if(id === 'sube' || id === 'baja') ns.forEach(n => { n.m = Math.max(24, Math.min(96, escalon(n.m, id === 'sube' ? 1 : -1))); });
  if(id === 'variar'){ const cuantas = Math.max(1, Math.round(ns.length * .25)); for(let k = 0; k < cuantas; k++){ const n = ns[Math.floor(Math.random() * ns.length)]; if(bat){ n.p = Math.max(0, Math.min(L - un, n.p + (Math.random() < .5 ? -un : un))); } else n.m = Math.max(24, Math.min(96, escalon(n.m, Math.random() < .5 ? -1 : 1) + (Math.random() < .15 ? 12 : 0))); } }
  if(id === 'aligerar'){ const fuertes = ns.filter(n => Math.abs(n.p / P.pulsos - Math.round(n.p / P.pulsos)) < 1e-6), resto = ns.filter(n => !fuertes.includes(n)); const quitar = new Set(resto.sort(() => Math.random() - .5).slice(0, Math.ceil(ns.length / 3))); ns = ns.filter(n => !quitar.has(n)); }
  if(id === 'redoble'){ const caja = (S.PIEZAS.find(z => z.id === 'caja') || {}).midi || 38, tom = (S.PIEZAS.find(z => z.id === 'tom') || {}).midi || 45, ini = L - 1; ns = ns.filter(n => n.p < ini - 1e-7 || ![caja, tom].includes(n.m)); for(let k = 0; k < P.sub; k++) ns.push({p:ini + k * un, d:un, m:k >= P.sub - 2 ? tom : caja, v:.5 + .5 * k / P.sub}); }
  const vistas = new Set(); clip.notas = ns.filter(n => { const k = n.m + '@' + n.p.toFixed(4); if(vistas.has(k)) return false; vistas.add(k); return true; });
  pintarTodo(); guardar(); toast('Hecho. Si no te convence, Deshacer lo devuelve.');
  if(!rep){ const b = proy.bucle; proy.bucle = true; arrancar(false); proy.bucle = b; setTimeout(() => { if(rep && !rep.grabando) parar(); }, largo(cj) * 60000 / proy.tempo + 150); }
}
const FORMAS = [
  {n:'Estrofa – estribillo, dos veces (A B A B)', f:'ABAB'}, {n:'Canción clásica (A A B A)', f:'AABA'},
  {n:'Con puente (A B A B C B)', f:'ABABCB'}, {n:'Larga (A A B A B C B B)', f:'AABABCBB'}
];
function montar(i){
  parar();
  const F = FORMAS[i]; if(!F) return;
  const clon = c => JSON.parse(JSON.stringify(c, (kk, v) => kk[0] === '_' ? undefined : v));
  const base = {A:proy.cajones[0], B:proy.cajones[1], C:proy.cajones[2]};
  marcar();
  if(!base.B) base.B = {nombre:'Estribillo', compases:base.A.compases, clips:{}};
  if(!base.C) base.C = {nombre:'Puente', compases:base.A.compases, clips:{}};
  const veces = {};
  proy.cajones = [...F.f].map(l => { const c = clon(base[l]); c.id = uid(); veces[l] = (veces[l] || 0) + 1; c.nombre = (base[l].nombre || l).replace(/ \d+$/, '') + (veces[l] > 1 ? ' ' + veces[l] : ''); return c; });
  sel.cajon = proy.cajones[0].id; proy.bucle = false;
  pintarTodo(); guardar(); toast('Canción montada con tus primeras partes. He quitado el bucle para que suene entera: dale al play.', 5200);
}

/* ---------- exportar ---------- */
async function renderizar(soloPista){
  const spp = 60 / proy.tempo, tot = total(), dur = tot * spp + 2.5, sr = 44100;
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new OC(2, Math.ceil(dur * sr), sr);
  const m = oc.createGain(); m.gain.value = .9; const comp = oc.createDynamicsCompressor(); comp.threshold.value = -8; comp.ratio.value = 4; m.connect(comp); comp.connect(oc.destination);
  const gs = {}; proy.pistas.forEach(p => { const v = soloPista ? (p.id === soloPista ? p.vol : 0) : volumenDe(p, proy.pistas); if(v > 0){ gs[p.id] = oc.createGain(); gs[p.id].gain.value = v; gs[p.id].connect(m); } });
  programar(oc, p => gs[p.id], 0, tot, pos => .05 + pos * spp, null);
  return oc.startRendering();
}
function bajar(blob, nombre){
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
const archivo = () => (proy.nombre || 'cancion').trim().replace(/[^\p{L}\p{N} _-]+/gu, '').replace(/\s+/g, '-').toLowerCase() || 'cancion';
function midi(){
  const P = CP(), ppq = 480, tpp = ppq * P.negra, ini = inicios();
  const vl = n => { const b = [n & 127]; while(n >>= 7) b.unshift((n & 127) | 128); return b; };
  const txt = s => [...new TextEncoder().encode(s)];
  const pista = evs => { evs.sort((a, b) => a.t - b.t || a.o - b.o); let t = 0; const d = []; evs.forEach(e => { d.push(...vl(Math.max(0, Math.round(e.t - t))), ...e.b); t = Math.max(t, Math.round(e.t)); }); d.push(0, 255, 47, 0); return [77,84,114,107, (d.length >>> 24) & 255, (d.length >>> 16) & 255, (d.length >>> 8) & 255, d.length & 255, ...d]; };
  const us = Math.round(60000000 / (proy.tempo * P.negra)), nombre = txt(proy.nombre);
  const pistas = [pista([{t:0, o:0, b:[255, 3, ...vl(nombre.length), ...nombre]}, {t:0, o:1, b:[255, 81, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255]}, {t:0, o:2, b:[255, 88, 4, P.cifra[0], P.cifra[1], 24, 8]}])];
  let canal = 0;
  proy.pistas.filter(p => p.tipo === 'midi').forEach(p => {
    const bat = p.inst === 'bateria', ch = bat ? 9 : (canal === 9 ? ++canal : canal), nm = txt(p.nombre); if(!bat) canal = Math.min(15, canal + 1);
    const evs = [{t:0, o:0, b:[255, 3, ...vl(nm.length), ...nm]}]; if(!bat) evs.push({t:0, o:1, b:[192 | ch, PROGRAMA_GM[p.inst] || 0]});
    proy.cajones.forEach((cj, k) => { const cl = cj.clips[p.id]; if(cl && cl.notas) cl.notas.forEach(n => { const t = (ini[k] + n.p) * tpp, v = Math.max(1, Math.min(127, Math.round((n.v || .8) * 127))); evs.push({t, o:3, b:[144 | ch, n.m, v]}, {t:t + Math.max(10, n.d * tpp - 2), o:2, b:[128 | ch, n.m, 0]}); }); });
    pistas.push(pista(evs));
  });
  const cab = [77,84,104,100, 0,0,0,6, 0,1, 0,pistas.length, (ppq >> 8) & 255, ppq & 255];
  return new Blob([new Uint8Array([...cab, ...pistas.flat()])], {type:'audio/midi'});
}
async function aRevision(){
  toast('Mezclando la canción…', 8000);
  const blob = S.wavDeBuffer(await renderizar());
  const ok = await new Promise(res => { try{ const r = indexedDB.open('altillolab-buzon', 1); r.onupgradeneeded = () => r.result.createObjectStore('entradas', {autoIncrement:true}); r.onsuccess = () => { const tx = r.result.transaction('entradas', 'readwrite'); tx.objectStore('entradas').add({titulo:proy.nombre, archivo:archivo() + '.wav', blob, fecha:new Date().toISOString().slice(0, 10), origen:'Estudio', tempo:proy.tempo, pulsos:CP().pulsos}); tx.oncomplete = () => res(true); tx.onerror = () => res(false); }; r.onerror = () => res(false); }catch(e){ res(false); } });
  if(!ok){ toast('No se ha podido pasar. Baja la mezcla en WAV y súbela en Revisión.', 4500); return; }
  toast('Enviada: se abre Revisión con una versión nueva'); abrirApp('revision', true);
}
async function bajarProyecto(){
  const audios = {}, ids = new Set(); proy.cajones.forEach(c => Object.values(c.clips).forEach(cl => cl && cl.audio && ids.add(cl.audio)));
  for(const id of ids){ const b = await idb('audios', 'readonly', s => s.get(id)); if(b) audios[id] = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
  bajar(new Blob([JSON.stringify({altillolab:'estudio', version:1, proyecto:JSON.parse(limpio()), audios})], {type:'application/json'}), archivo() + '.altillolab.json');
}
async function abrirProyecto(file){
  try{
    const x = JSON.parse(await file.text()); if(x.altillolab !== 'estudio' || !x.proyecto) throw 0;
    for(const id of Object.keys(x.audios || {})){ const b = await (await fetch(x.audios[id])).blob(); await idb('audios', 'readwrite', s => s.put(b, id)); }
    parar(); proy = x.proyecto; proy.id = uid(); olvidarHistoria(); await cargarAudios(); pintarTodo(); guardar(); toast('Proyecto abierto');
  }catch(e){ toast('Ese archivo no es un proyecto del Estudio'); }
}
async function traerAudio(file){
  const p = pistaSel(); if(!p || p.tipo !== 'audio' || !file) return;
  try{
    const buf = await ctx().decodeAudioData(await file.arrayBuffer()); marcar();
    const id = uid(); buffers.set(id, buf); await idb('audios', 'readwrite', s => s.put(file, id));
    repartirAudio(p, id, buf.duration, proy.cajones.indexOf(cajonSel()), false); pintarTabla(); pintarHerr(); guardar(); toast('Audio colocado desde ' + cajonSel().nombre);
  }catch(e){ toast('No he podido leer ese audio'); }
}

/* el Teleprompter (y lo que venga) escucha en qué segundo de la canción vamos */
// también por un canal del navegador, para el Teleprompter abierto en otra pestaña o ventana
let canal = null; try{ canal = new BroadcastChannel('altillolab-transporte'); }catch(e){}
let ultimoAviso = 0;
function avisarMarcos(seg, sonandoYa){
  const msg = {altillolab:'tiempo', t:seg, sonando:sonandoYa, cancion:proy.nombre, tempo:proy.tempo};
  document.querySelectorAll('#cajoneraCuerpo iframe').forEach(f => { try{ f.contentWindow.postMessage(msg, '*'); }catch(e){} });
  const ahora = performance.now();
  if(canal && (ahora - ultimoAviso > 40 || !sonandoYa)){ ultimoAviso = ahora; try{ canal.postMessage(msg); }catch(e){} }
}
function ordenTransporte(d){
  if(!d || d.altillolab !== 'transporte') return;
  if(d.orden === 'play' && !rep) arrancar(false);
  if(d.orden === 'parar' && rep) parar();
}
window.addEventListener('message', e => {
  if(e.origin!==location.origin || ![...document.querySelectorAll('#cajoneraCuerpo iframe')].some(f=>f.contentWindow===e.source))return;
  if(e.data?.altillolab==='recibir'){
    if(e.data.destino==='estudio'){if(rep&&!rep.grabando)parar();cerrarApp();seleccionEnvio=e.data.clave;avisarFuera(true);}
    else if(e.data.destino==='teleprompter')abrirApp('teleprompter',true);
  }else ordenTransporte(e.data);
});
if(canal) canal.onmessage = e => ordenTransporte(e.data);

/* ---------- muelle y cajonera ---------- */
let appAbierta = null;
function pintarMuelle(){ $('#muelle').innerHTML = APPS.map(a => `<button data-app="${a.id}" aria-pressed="${appAbierta === a.id}">${a.nombre}</button>`).join(''); }
function cerrarApp(){ appAbierta = null; $('#cajonera').inert=true; $('#cajonera').classList.remove('abierta'); $('#cajonera').setAttribute('aria-hidden', 'true'); pintarMuelle(); }
function abrirApp(id, recargar){
  const a = APPS.find(x => x.id === id), cuerpo = $('#cajoneraCuerpo'); if(!a) return;
  if(appAbierta === id && !recargar){ cerrarApp(); return; }
  appAbierta = id; $('#cajoneraTitulo').textContent = a.nombre;
  const fuera = $('#cajoneraFuera'); fuera.hidden = !a.url; if(a.url) fuera.href = a.url;
  [...cuerpo.children].forEach(x => x.hidden = true);
  let el = cuerpo.querySelector(`[data-panel="${id}"]`);
  if(a.url){
    if(!el){ el = document.createElement('iframe'); el.dataset.panel = id; el.name='altillolab-estudio'; el.title = a.nombre; el.allow = 'microphone; midi'; el.src = a.url; cuerpo.appendChild(el); }
    else if(recargar) el.src = a.url;
  }else{
    if(!el){ el = document.createElement('div'); el.className = 'panel'; el.dataset.panel = id; cuerpo.appendChild(el); }
    if(id === 'afinador') panelAfinador(el); else panelAjustes(el);
  }
  el.hidden = false; $('#cajonera').inert=false; $('#cajonera').classList.add('abierta'); $('#cajonera').setAttribute('aria-hidden', 'false'); pintarMuelle();
}
function panelAfinador(el){
  el.innerHTML = `<p>Toca una cuerda o canta una nota larga cerca del micro. La aguja en el centro es afinada.</p>
    <div class="afin-nota" id="afinNota">–</div>
    <div class="afin-regla"><i id="afinAguja"></i></div>
    <p class="afin-txt" id="afinTxt">${flujo ? 'Escuchando…' : ''}</p>
    ${flujo ? '' : `<button class="btn" id="afinEncender">Encender el micro</button>`}
    <h3>Notas de referencia</h3>
    <div class="cuerdas">${[['Mi grave',40],['La',45],['Re',50],['Sol',55],['Si',59],['Mi agudo',64],['La 440',69]].map(([n, m]) => `<button class="btn contorno sm" data-ref="${m}">${n}</button>`).join('')}</div>
    <p>Las seis primeras son las cuerdas al aire de la guitarra, de la sexta a la primera.</p>`;
  if(flujo) afinar();
}
async function panelAjustes(el){
  let entradas = [];
  try{ entradas = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput'); }catch(e){}
  el.innerHTML = `<h3>Entrada de sonido</h3>
    <p>Elige el micro o la tarjeta de sonido. Si los nombres salen vacíos, enciende primero el micro y vuelve a abrir este panel.</p>
    <select class="txt" id="ajEntrada"><option value="">La que use el sistema</option>${entradas.map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === ajustes.entrada ? 'selected' : ''}>${esc(d.label || 'Entrada ' + (i + 1))}</option>`).join('')}</select>
    <div class="botones"><button class="btn sm" id="ajMicro">${flujo ? 'Apagar el micro' : 'Encender el micro'}</button></div>
    <h3>Retraso de la grabación</h3>
    <p>El ordenador tarda unos milisegundos entre que suena el clic y graba tu voz. El Estudio lo compensa solo. Si al escuchar tu toma suena tarde respecto al clic, sube el número; si suena adelantada, bájalo.</p>
    <label class="mando">Compensar <input type="number" id="ajLat" min="0" max="500" step="5" value="${latenciaMs()}"> ms</label>
    <div class="botones"><button class="btn contorno sm" id="ajLatAuto">Volver al automático</button></div>
    <h3>Retraso al tocar</h3>
    ${medidorSalida()}
    <p>Al grabar notas (teclado MIDI, pantalla u ordenador) el Estudio resta ese retraso para que queden a tiempo. Si aun así quedan tarde, sube el número; si quedan adelantadas, bájalo.</p>
    <label class="mando">Compensar notas <input type="number" id="ajLatTocar" min="0" max="500" step="5" value="${retrasoTocarMs()}"> ms</label>
    <div class="botones"><button class="btn contorno sm" id="ajLatTocarAuto">Volver al automático</button></div>
    <h3>Teclado MIDI</h3>
    <p>Conecta el teclado por USB antes de abrir la página y toca «Conectar teclado MIDI» debajo del lienzo. La primera vez el navegador te pide permiso; luego se conecta sola. Las teclas suenan en la pista elegida y los pads van a la pista de batería. Con REC se graba lo que tocas; con el editor de notas abierto, cada nota se escribe en la línea amarilla. Funciona en Chrome y Edge (Firefox pide un permiso extra); en Safari y en iPhone no.</p>`;
}
function medidorSalida(){
  const ms = salidaMs(), malo = ms > 50;
  return `<p class="medida-salida ${malo ? 'mala' : 'buena'}"><b>Tu salida de sonido tarda ${ms} ms.</b> ${ms <= 25 ? 'Va muy bien: casi no se nota.' : ms <= 50 ? 'Se nota poco. Con tarjeta de sonido o altavoces por cable puede bajar.' : 'Es mucho: casi seguro son auriculares o altavoz Bluetooth. Para tocar, usa cable o tarjeta de sonido.'}</p>
    <p>Para que baje: auriculares o altavoces por cable (el Bluetooth suma 150-250 ms), cierra otras pestañas con sonido y, en Windows, usa la tarjeta de sonido como salida del sistema. La primera nota tras abrir la página siempre tarda algo más.</p>`;
}
/* ---------- teclado MIDI ---------- */
// Web MIDI: Chrome y Edge (y Firefox con permiso). Necesita https o localhost.
let accesoMidi = null, pedal = false;
const sostenidas = new Map();
function soltarMidi(m, f){ const k = (f || '') + '|' + m; if(pedal) sostenidas.set(k, [m, f]); else notaFuera(m, f); }
function nombreNota(m){ return NOTAS[m % 12] + (Math.floor(m / 12) - 1); }
function mensajeMidi(e, nombre){
  const [st, d1, d2] = e.data, tipo = st & 240, canal = st & 15;
  if(st >= 240) return; // reloj, sensado activo...
  const bat = canal === 9 ? proy.pistas.find(p => p.tipo === 'midi' && p.inst === 'bateria') : null, f = bat && bat.id !== sel.pista ? bat.id : undefined;
  if(tipo === 144 && d2 > 0){
    sostenidas.delete((f || '') + '|' + d1); notaDentro(d1, Math.max(.25, d2 / 127), f);
    $('#estadoMidi').textContent = `${nombre} · ${canal === 9 ? 'pad' : nombreNota(d1)}`; $('#estadoMidi').classList.add('vivo'); clearTimeout(mensajeMidi.t); mensajeMidi.t = setTimeout(() => $('#estadoMidi').classList.remove('vivo'), 160);
  }
  else if(tipo === 128 || (tipo === 144 && d2 === 0)) soltarMidi(d1, f);
  else if(tipo === 176 && d1 === 64){ pedal = d2 >= 64; if(!pedal){ sostenidas.forEach(([m, ff]) => notaFuera(m, ff)); sostenidas.clear(); } }
  else if(tipo === 176 && (d1 === 120 || d1 === 123)){ pedal = false; sostenidas.clear(); Object.keys(sonando).forEach(k => { const i = k.lastIndexOf('|'); notaFuera(+k.slice(i + 1), i > 0 ? k.slice(0, i) : undefined); }); }
}
function engancharMidi(){
  const nombres = [];
  accesoMidi.inputs.forEach(inp => {
    if(/through/i.test(inp.name || '')) return;
    const nombre = (inp.name || 'Teclado').replace(/\s*(MIDI|Port|Puerto)\s*\d*$/i, '').trim() || 'Teclado';
    nombres.push(nombre); inp.onmidimessage = e => mensajeMidi(e, nombre);
  });
  const unicos = [...new Set(nombres)];
  $('#estadoMidi').textContent = unicos.length ? '● ' + unicos.join(', ') : 'No veo ningún teclado. Enchúfalo por USB y se conecta solo.';
  $('#estadoMidi').classList.toggle('ok', unicos.length > 0);
  $('#bMidi').textContent = unicos.length ? 'Teclado MIDI conectado' : 'Conectar teclado MIDI';
  if(unicos.length && ac && !engancharMidi.avisado && salidaMs() > 50){ engancharMidi.avisado = 1; toast(`Tu sonido sale con ${salidaMs()} ms de retraso (¿Bluetooth?). Mira «Micro y ajustes».`, 6000); }
}
async function conectarMidi(callado){
  if(!navigator.requestMIDIAccess){ if(!callado) $('#estadoMidi').textContent = 'Este navegador no lee MIDI. Abre el Estudio en Chrome o Edge.'; return; }
  if(!window.isSecureContext){ if(!callado) $('#estadoMidi').textContent = 'El MIDI solo funciona con la página en https.'; return; }
  try{
    accesoMidi = accesoMidi || await navigator.requestMIDIAccess();
    accesoMidi.onstatechange = engancharMidi; engancharMidi();
  }catch(e){ if(!callado) $('#estadoMidi').textContent = 'El navegador no ha dado permiso para el MIDI. Mira el candado de la barra de direcciones.'; }
}
// si ya diste permiso otra vez, se conecta sola al abrir
(async () => { try{ const q = navigator.permissions && await navigator.permissions.query({name:'midi'}); if(q && q.state === 'granted') conectarMidi(true); }catch(e){} })();

/* ---------- eventos ---------- */
function cambio(fn){ parar(); marcar(); fn(); pintarTodo(); guardar(); }
document.addEventListener('click', async e => {
  const b = e.target.closest('button, .cc, label.btn'); if(!b) return;
  if(b.dataset.app){ abrirApp(b.dataset.app); return; }
  if(b.id === 'cajoneraCerrar'){ cerrarApp(); return; }
  if(b.id === 'guiaCerrar'){ $('#guia').hidden = true; try{ localStorage.setItem('altillolab-estudio-guia', '1'); }catch(err){} return; }
  if(b.id === 'guiaVer'){ $('#guia').hidden = false; $('#guia').scrollIntoView({behavior:'smooth', block:'center'}); return; }
  if(b.id==='opciones'){const t=$('#avanzado'); t.hidden=!t.hidden; b.setAttribute('aria-expanded',!t.hidden); return;}
  if(b.id==='masCuerdas'){
    cambio(()=>{const p={id:uid(),tipo:'midi',nombre:'Cuerdas',inst:'cuerdas',vol:.75,mudo:false,solo:false};
      proy.pistas.push(p);sel.pista=p.id;});
    $('.fila.sel').scrollIntoView({block:'center'});
    toast('Prueba el teclado o elige una rueda de acordes.');return;
  }
  if(b.id==='aCine'){
    if(rep?.grabando){toast('Termina la grabación antes de enviar.');return;}
    parar(); b.disabled=true;b.textContent='Preparando mezcla…';
    try{const titulo=proy.nombre;
      await LabEnvios.enviar({tipo:'mezcla',destino:'cine',titulo,origen:'Estudio'},S.wavDeBuffer(await renderizar()));
    }catch{toast('No se pudo crear la mezcla. Prueba con menos compases.');}
    finally{b.disabled=false;b.textContent='Enviar mezcla a Cine';}return;
  }
  if(b.id === 'bPlay'){ rep ? parar() : arrancar(false); return; }
  if(b.id === 'bRec'){
    if(rep && rep.grabando){ parar(); return; }
    const p = pistaSel(); if(!p){ toast('Añade una pista primero'); return; }
    if(p.tipo === 'audio' && !(await micro())) return;
    arrancar(true); toast(p.tipo === 'audio' ? 'Un compás de claqueta y grabas' : 'Un compás de claqueta y tocas'); return;
  }
  if(b.id === 'bBucle'){ proy.bucle = !proy.bucle; b.setAttribute('aria-pressed', proy.bucle); if(rep && !rep.grabando){ arrancar(false); } guardar(); return; }
  if(b.id === 'bClic'){ proy.clic = !proy.clic; b.setAttribute('aria-pressed', proy.clic); guardar(); return; }
  if(b.id === 'bAjustar'){ proy.ajustar = !proy.ajustar; b.setAttribute('aria-pressed', proy.ajustar); pintarTeclado(); guardar(); return; }
  if(b.id==='soloEscala'||b.id==='rSoloEscala'){proy.soloEscala=!proy.soloEscala;actualizarEscala();return;}
  if(b.id === 'bDeshacer'){ deshacer(); return; }
  if(b.id === 'bRehacer'){ rehacer(); return; }
  if(b.id === 'bMidi'){ ctx(); conectarMidi(); return; }
  if(b.id === 'octMenos' || b.id === 'octMas'){ octava = Math.max(1, Math.min(6, octava + (b.id === 'octMas' ? 1 : -1))); pintarTeclado(); return; }
  if(b.dataset.celda){ const [pid, cid] = b.dataset.celda.split('|'); elegir(pid, cid); if(leerFuera()) avisarFuera(); return; }
  if(b.dataset.comp){ const cj = proy.cajones.find(c => c.id === b.dataset.cj), nv = Math.max(1, Math.min(32, cj.compases + +b.dataset.comp)); if(nv !== cj.compases) cambio(() => { cj.compases = nv; const L = largo(cj); Object.values(cj.clips).forEach(cl => { if(cl && cl.notas) cl.notas = cl.notas.filter(n => n.p < L - 1e-7); }); }); return; }
  if(b.classList.contains('cc')){ if(e.target.tagName !== 'INPUT') elegir(null, b.dataset.cajon); else if(sel.cajon !== b.dataset.cajon) elegir(null, b.dataset.cajon); return; }
  if(b.id === 'masCajon'){ cambio(() => { const c = {id:uid(), nombre:'Parte ' + (proy.cajones.length + 1), compases:cajonSel().compases, clips:{}}; proy.cajones.push(c); sel.cajon = c.id; }); return; }
  if(b.id === 'masMidi' || b.id === 'masAudio'){ cambio(() => { const p = b.id === 'masMidi' ? {id:uid(), nombre:'Teclado ' + (proy.pistas.length + 1), tipo:'midi', inst:'piano', vol:.8, mudo:false, solo:false} : {id:uid(), nombre:'Audio ' + (proy.pistas.length + 1), tipo:'audio', vol:.9, mudo:false, solo:false}; proy.pistas.push(p); sel.pista = p.id; }); return; }
  if(b.dataset.mudo){ const p = pistaDe(b.dataset.mudo); p.mudo = !p.mudo; b.setAttribute('aria-pressed', p.mudo); mezclar(); guardar(); return; }
  if(b.dataset.solo){ const p = pistaDe(b.dataset.solo); p.solo = !p.solo; b.setAttribute('aria-pressed', p.solo); mezclar(); guardar(); return; }
  if(b.dataset.quitarPista){ const p = pistaDe(b.dataset.quitarPista); if(await dialogo(`¿Quitar la pista «${p.nombre}» con todo lo que tiene?`)) cambio(() => { proy.pistas = proy.pistas.filter(x => x !== p); proy.cajones.forEach(c => delete c.clips[p.id]); }); return; }
  if(b.dataset.h){
    const p = pistaSel(), cj = cajonSel(), k = proy.cajones.indexOf(cj);
    switch(b.dataset.h){
      case 'editar': abrirRollo(); break;
      case 'copiar': porta = {tipo:p.tipo, clip:JSON.parse(JSON.stringify(cj.clips[p.id], (kk, v) => kk[0] === '_' ? undefined : v)), compases:cj.compases}; pintarHerr(); toast('Copiado. Elige otra parte y pega.'); break;
      case 'pegar': cambio(() => { const cl = JSON.parse(JSON.stringify(porta.clip)), L = largo(cj); if(cl.notas) cl.notas = cl.notas.filter(n => n.p < L - 1e-7); cj.clips[p.id] = cl; }); break;
      case 'vaciar': cambio(() => { delete cj.clips[p.id]; }); break;
      case 'duplicar': cambio(() => { const c = JSON.parse(JSON.stringify(cj, (kk, v) => kk[0] === '_' ? undefined : v)); c.id = uid(); c.nombre = cj.nombre + ' 2'; proy.cajones.splice(k + 1, 0, c); sel.cajon = c.id; }); break;
      case 'izq': cambio(() => { proy.cajones.splice(k, 1); proy.cajones.splice(k - 1, 0, cj); }); break;
      case 'der': cambio(() => { proy.cajones.splice(k, 1); proy.cajones.splice(k + 1, 0, cj); }); break;
      case 'borrar-cajon': if(await dialogo(`¿Quitar la parte «${cj.nombre}» entera?`)) cambio(() => { proy.cajones.splice(k, 1); sel.cajon = proy.cajones[Math.max(0, k - 1)].id; }); break;
    }
    return;
  }
  if(b.dataset.r){ accionRollo(b.dataset.r); return; }
  if(b.id === 'rolloCerrar'){ $('#rollo').classList.remove('abierto'); rollo = null; return; }
  if(b.id==='cancionVacia'){
    parar();
    if(!(await guardarAhora())){toast('Guarda una copia antes de cambiar de canción.');return;}
    proy=proyectoNuevo(false);proy.nombre='Mi canción '+(indice.length+1);
    olvidarHistoria();pintarTodo();guardarAhora();avisarFuera(true);
    toast('Canción vacía lista. Pulsa «Añadir a la canción» para colocar tu idea.');return;
  }
  if(b.id === 'pegarFuera'){ await importarIdea(b); return; }
  if(b.id === 'tirarFuera'){ const x=leerFuera(); if(x)LabEnvios.quitar(x); avisarFuera(); return; }
  if(b.id === 'afinEncender' || b.id === 'ajMicro'){ if(flujo && b.id === 'ajMicro') apagarMicro(); else await micro(); abrirApp(appAbierta, true); return; }
  if(b.dataset.ref){ const c = ctx(); S.voz(c, master, 'organo', +b.dataset.ref, c.currentTime, 2.2, .8); return; }
  if(b.id === 'ajLatTocarAuto'){ ajustes.latTocar = -1; guardarAjustes(); $('#ajLatTocar').value = retrasoTocarMs(); return; }
  if(b.id === 'ajLatAuto'){ ajustes.latencia = -1; guardarAjustes(); $('#ajLat').value = latenciaMs(); return; }
  if(b.id === 'xMezcla'){ toast('Mezclando…', 8000); bajar(S.wavDeBuffer(await renderizar()), archivo() + '.wav'); toast('Mezcla lista: mira en Descargas'); return; }
  if(b.id === 'xMidi'){ bajar(midi(), archivo() + '.mid'); toast('MIDI listo: mira en Descargas'); return; }
  if(b.id === 'xPistas'){ toast('Sacando cada pista…', 12000); for(const p of proy.pistas){ bajar(S.wavDeBuffer(await renderizar(p.id)), archivo() + '_' + p.nombre.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() + '.wav'); await new Promise(r => setTimeout(r, 500)); } toast('Pistas listas: mira en Descargas'); return; }
  if(b.id === 'aRevision'){ aRevision(); return; }
  if(b.id === 'bajarProy'){ bajarProyecto(); return; }
  if(b.id === 'nuevoProy'){ parar(); await guardarAhora(); proy = proyectoNuevo(false); olvidarHistoria(); pintarTodo(); guardar(); toast('Canción nueva'); return; }
  if(b.id === 'borrarProy'){ if(!(await dialogo(`¿Borrar «${proy.nombre}» de este navegador? No se puede deshacer.`))) return; parar(); clearTimeout(guardar.t); await idb('proyectos', 'readwrite', s => s.delete(proy.id)); indice = indice.filter(i => i.id !== proy.id); const otro = indice[0] && await idb('proyectos', 'readonly', s => s.get(indice[0].id)); proy = otro ? JSON.parse(otro) : proyectoNuevo(true); olvidarHistoria(); await cargarAudios(); pintarTodo(); guardar(); return; }
});
document.addEventListener('dblclick', e => { const c = e.target.closest('.celda'); if(c){ const p = pistaSel(); if(p && p.tipo === 'midi') abrirRollo(); } });
document.addEventListener('input', e => {
  const t = e.target;
  if(t.dataset.vol){ pistaDe(t.dataset.vol).vol = +t.value; mezclar(); guardar(); }
  if(t.id === 'nombreProy'){ proy.nombre = t.value; guardar(); avisarFuera(); }
  if(t.dataset.nombrePista){ pistaDe(t.dataset.nombrePista).nombre = t.value; guardar(); }
  if(t.dataset.nombreCajon){ proy.cajones.find(c => c.id === t.dataset.nombreCajon).nombre = t.value; guardar(); }
  if(t.id === 'ajLatTocar'){ ajustes.latTocar = Math.max(0, +t.value || 0); guardarAjustes(); }
  if(t.id === 'ajLat'){ ajustes.latencia = Math.max(0, +t.value || 0); guardarAjustes(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if(t.id==='ideaRecibida'){seleccionEnvio=t.value;avisarFuera();return;}
  if(t.id==='parteDestino'){if(t.value==='nueva')return; elegir(null,t.value);return;}
  if(t.id === 'tempo'){ const v = Math.max(40, Math.min(240, Math.round(+t.value) || proy.tempo)); const hayAudio = proy.cajones.some(c => Object.values(c.clips).some(cl => cl && cl.audio)); marcar(); proy.tempo = v; t.value = v; if(rep) arrancar(false); guardar(); pintarTabla(); if(hayAudio) toast('El audio grabado no cambia de tempo: solo las notas.', 3800); }
  if(t.id === 'compas'){ parar(); cambio(() => { proy.compas = t.value; }); }
  if(t.id==='tonica'||t.id==='rTonica'){ marcar(); proy.tonica=+t.value; actualizarEscala(); }
  if(t.id === 'ritmoAtlas' && t.value){ ponerRitmo(t.value); }
  if(t.id === 'ruedaIdea' && t.value){ ponerRueda(+t.value); }
  if(t.id === 'transformar' && t.value){ transformar(t.value); }
  if(t.id === 'montar' && t.value){ const v = +t.value; t.value = ''; if(proy.cajones.length <= 3 || await dialogo('Voy a rehacer la fila de partes con las tres primeras. Las demás se quitan (Deshacer los devuelve). ¿Sigo?')) montar(v); }
  if(t.id==='escala'||t.id==='rEscala'){ marcar(); proy.escala=t.value; actualizarEscala(); }
  if(t.id === 'cuadrar'){ proy.cuadrar = +t.value; guardar(); }
  if(t.dataset.inst){ marcar(); pistaDe(t.dataset.inst).inst = t.value; pintarTabla(); pintarHerr(); pintarTeclado(); guardar(); }
  if(t.dataset.nombrePista || t.dataset.nombreCajon){ pintarHerr(); avisarFuera(); }
  if(t.id === 'rDur' && rollo){ rollo.dur = +t.value; }
  if(t.id === 'rRej' && rollo){ rollo.rej = +t.value; }
  if(t.id === 'listaProy' && t.value){ parar(); await guardarAhora(); const x = await idb('proyectos', 'readonly', s => s.get(t.value)); if(x){ proy = JSON.parse(x); olvidarHistoria(); await cargarAudios(); pintarTodo(); guardar(); } }
  if(t.id === 'subirProy' && t.files[0]){ abrirProyecto(t.files[0]); t.value = ''; }
  if(t.id === 'traerAudio' && t.files[0]){ traerAudio(t.files[0]); }
  if(t.id === 'ajEntrada'){ ajustes.entrada = t.value; guardarAjustes(); if(flujo){ apagarMicro(); await micro(); } }
});
document.addEventListener('focusin', e => { const f = e.target.closest('.fila[data-pista]'); if(f && e.target.closest('.cabp') && f.dataset.pista !== sel.pista) elegir(f.dataset.pista, null); });
{ const li = $('#rolloLienzo');
  li.addEventListener('pointerdown', bajaRollo); li.addEventListener('pointermove', mueveRollo); li.addEventListener('pointerup', sueltaRollo);
  li.addEventListener('pointercancel', () => { gesto = null; if(rollo) pintarRollo(); });
  li.addEventListener('dblclick', e => { const el = e.target.closest('.nota'); if(!el || !rollo) return; const n = asegurarClip(rollo.cj, rollo.p).notas[+el.dataset.i]; rollo.sel = new Set([n]); borrarElegidas(); }); }
$('#rolloNombres').addEventListener('click', e => { const d = e.target.closest('[data-fila-m]'); if(d && rollo){ const c = ctx(); mezclar(); S.nota(c, nodo(rollo.p), rollo.p.inst, +d.dataset.filaM, c.currentTime, .4, .8); } });
// teclado en pantalla
const tec = $('#teclado'), punteros = {};
tec.addEventListener('pointerdown', e => { const k = e.target.closest('[data-nota]'); if(!k) return; e.preventDefault(); punteros[e.pointerId] = +k.dataset.nota; notaDentro(+k.dataset.nota, .8); });
const soltarPuntero = e => { if(punteros[e.pointerId] != null){ notaFuera(punteros[e.pointerId]); delete punteros[e.pointerId]; } };
['pointerup','pointercancel','pointerleave'].forEach(n => tec.addEventListener(n, soltarPuntero)); window.addEventListener('pointerup', soltarPuntero);
// botonera de acordes
{ const ap = $('#acordesPad');
  ap.addEventListener('pointerdown', e => { const k = e.target.closest('[data-grado]'); if(!k) return; e.preventDefault(); acordeDentro(+k.dataset.grado, 'p' + e.pointerId); });
  ['pointerup', 'pointercancel'].forEach(n => window.addEventListener(n, e => acordeFuera('p' + e.pointerId)));
  ap.addEventListener('pointerleave', e => acordeFuera('p' + e.pointerId)); }
// teclado del ordenador
const teclasAbajo = {};
function notaDeTecla(k){
  const p = pistaSel(); if(!p || p.tipo !== 'midi') return null;
  if(p.inst === 'bateria'){ const i = TECLAS_BAT.indexOf(k); return i >= 0 && S.PIEZAS[i] ? S.PIEZAS[i].midi : null; }
  return TECLAS_PC[k] != null ? 12 * (octava + 1) + TECLAS_PC[k] : null;
}
document.addEventListener('keyup', e => { if(e.code === 'Space' && e.target.tagName === 'BUTTON') e.preventDefault(); }, true);
document.addEventListener('keydown', e => {
  if(e.target.matches('input, select, textarea')||document.querySelector('.lab-recibo[open]')) return;
  const mod = e.metaKey || e.ctrlKey, kk = e.key.toLowerCase();
  if(mod && !e.altKey && (kk === 'z' || kk === 'y')){ e.preventDefault(); (kk === 'y' || e.shiftKey) ? rehacer() : deshacer(); return; }
  if(rollo && mod && kk === 'a'){ e.preventDefault(); rollo.sel = new Set(asegurarClip(rollo.cj, rollo.p).notas.filter(n=>rollo.filas.includes(n.m))); pintarRollo(); return; }
  if(rollo && !mod && (kk === 'delete' || kk === 'backspace') && rollo.sel.size){ e.preventDefault(); borrarElegidas(); return; }
  if(rollo && !mod && kk.startsWith('arrow') && flechaRollo(kk, e.shiftKey)){ e.preventDefault(); return; }
  if(rollo && kk === 'escape' && rollo.sel.size){ rollo.sel = new Set(); pintarRollo(); return; }
  if(mod || e.altKey) return;
  const k = e.key.toLowerCase();
  if(e.code === 'Space'){ e.preventDefault(); if(e.repeat)return; if(document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur(); rep ? parar() : arrancar(false); return; }
  if(e.repeat) return;
  if(k === 'r'){ $('#bRec').click(); return; }
  if(k === 'z' || k === 'x'){ octava = Math.max(1, Math.min(6, octava + (k === 'x' ? 1 : -1))); pintarTeclado(); return; }
  if(k === 'escape'){ if(rollo){ $('#rolloCerrar').click(); } else if(appAbierta) cerrarApp(); return; }
  if(/^[1-7]$/.test(k) && !rollo){ acordeDentro(+k - 1, 'k' + k); return; }
  const m = notaDeTecla(k); if(m != null){ teclasAbajo[k] = m; notaDentro(m, .8); }
});
document.addEventListener('keyup', e => { if(/^[1-7]$/.test(e.key)) acordeFuera('k' + e.key); });
document.addEventListener('keyup', e => { const k = e.key.toLowerCase(); if(teclasAbajo[k] != null){ notaFuera(teclasAbajo[k]); delete teclasAbajo[k]; } });
window.addEventListener('storage', e=>{if(!e.key||e.key===LabEnvios.anterior||e.key.startsWith(LabEnvios.prefix))avisarFuera();});
window.addEventListener('focus', ()=>{if(!$('#avisoFuera').contains(document.activeElement))avisarFuera();});

/* ---------- arranque ---------- */
// el navegador solo deja encender el sonido tras un gesto: lo despertamos con el primero, así la primera nota ya no llega tarde
['pointerdown', 'keydown', 'touchstart'].forEach(n => document.addEventListener(n, function despertar(){ ctx(); ['pointerdown', 'keydown', 'touchstart'].forEach(x => document.removeEventListener(x, despertar, true)); }, true));
(async function(){
  await abrirDB();
  indice = (await idb('meta', 'readonly', s => s.get('indice'))) || [];
  const ultimo = await idb('meta', 'readonly', s => s.get('ultimo')), txt = ultimo && await idb('proyectos', 'readonly', s => s.get(ultimo));
  try{ proy = txt ? JSON.parse(txt) : null; }catch(e){ proy = null; }
  if(!proy) proy = proyectoNuevo(true);
  pintarMuelle(); pintarTodo(); avisarFuera(!!seleccionEnvio);
  try{ $('#guia').hidden = !!localStorage.getItem('altillolab-estudio-guia'); }catch(e){ $('#guia').hidden = false; }
  if(txt){ await cargarAudios(); pintarTabla(); }
  if(!txt) guardar();
})();
window.__estudio = {get proy(){ return proy; }, renderizar, midi, mensajeMidi, abrirRollo, get rollo(){ return rollo; }, arrancar, parar, notaDentro, notaFuera, pegarFuera, get rep(){ return rep; }};
})();
