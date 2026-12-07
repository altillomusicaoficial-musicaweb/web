/* Acordes comunes de las herramientas de AltilloLAB (Termograma, Armonía, Estudio).
   Cada acorde lleva: sus intervalos, su «temperatura» (0 = reposo, 100 = máxima tensión),
   una postura de guitarra y a dónde tiende a resolver.

   LA TEMPERATURA ES UNA PROPUESTA DE OÍDO, no una medida física: depende del contexto,
   del registro y de quién escucha. Para cambiarla basta con tocar el número «t» de cada acorde. */
(function(){
'use strict';
const NOTAS = ['Do','Re♭','Re','Mi♭','Mi','Fa','Fa♯','Sol','La♭','La','Si♭','Si'];
const NOTAS_EN = ['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];

const ZONAS = [
  {id:'casa',  nombre:'En casa',             de:0,  txt:'Reposo. Aquí se acaba una canción sin que nadie pregunte nada.'},
  {id:'dulce', nombre:'Dulce, en paz',       de:15, txt:'Reposo con color: notas añadidas que no piden nada, solo abrigan.'},
  {id:'aire',  nombre:'En suspensión',       de:30, txt:'Ni mayor ni menor, o flotando. No aprieta, pero deja la pregunta en el aire.'},
  {id:'tibio', nombre:'Relajadamente tenso', de:45, txt:'Tensión cómoda: se puede vivir un rato aquí, aunque el cuerpo sabe que hay que moverse.'},
  {id:'tenso', nombre:'Tensión',             de:65, txt:'Piden salida. Si te quedas en ellos, el oído se inclina hacia delante.'},
  {id:'rojo',  nombre:'Al rojo',             de:85, txt:'Varias notas chocando a la vez. Máxima necesidad de resolver.'}
];

/* i = semitonos desde la fundamental; g = postura de guitarra con la fundamental en la 5ª cuerda
   (trastes relativos al de la fundamental, de la 6ª a la 1ª cuerda; null = cuerda que no suena);
   res = camino de resolución: [semitonos hasta la nueva fundamental, acorde de llegada] */
const CALIDADES = [
  {id:'5',      suf:'5',        nombre:'Quinta (sin tercera)',        i:[0,7,12],        t:2,  g:[null,0,2,2,null,null], txt:'Sin tercera no hay ni alegría ni pena: pura fuerza. La gaita, el bordón y el rock.'},
  {id:'',       suf:'',         nombre:'Mayor',                       i:[0,4,7],         t:5,  g:[null,0,2,2,2,0],       txt:'La casa con las ventanas abiertas.'},
  {id:'6',      suf:'6',        nombre:'Mayor con sexta',             i:[0,4,7,9],       t:10, g:[null,0,2,2,2,2],       txt:'Mayor con una sonrisa antigua: bolero, swing, copla.'},
  {id:'m',      suf:'m',        nombre:'Menor',                       i:[0,3,7],         t:12, g:[null,0,2,2,1,0],       txt:'La misma casa de noche. Reposa igual, con otra luz.'},
  {id:'add9',   suf:'add9',     nombre:'Mayor con novena añadida',    i:[0,4,7,14],      t:16, g:[null,0,2,4,2,0],       txt:'Mayor con aire: la novena brilla sin molestar.'},
  {id:'69',     suf:'6/9',      nombre:'Seis-nueve',                  i:[0,4,7,9,14],    t:18, g:[null,0,-1,-1,0,0],     txt:'Final de bossa. Todo es consonante y aun así tiene misterio.'},
  {id:'maj7',   suf:'maj7',     nombre:'Mayor con séptima mayor',     i:[0,4,7,11],      t:22, g:[null,0,2,1,2,0],       txt:'Dulce y un poco soñador. La séptima mayor roza la tónica sin empujarla.'},
  {id:'maj9',   suf:'maj9',     nombre:'Mayor con séptima y novena',  i:[0,4,7,11,14],   t:24, g:[null,0,-1,1,0,null],   txt:'Domingo por la mañana.'},
  {id:'m7',     suf:'m7',       nombre:'Menor séptima',               i:[0,3,7,10],      t:26, g:[null,0,2,0,1,0],       txt:'Menor suavizado: melancolía sin drama. El colchón del soul.'},
  {id:'m9',     suf:'m9',       nombre:'Menor novena',                i:[0,3,7,10,14],   t:28, g:[null,0,-2,0,0,null],   txt:'Terciopelo. Neo soul y baladas de madrugada.'},
  {id:'sus2',   suf:'sus2',     nombre:'Suspendido de segunda',       i:[0,2,7],         t:30, g:[null,0,2,2,0,0],       txt:'La tercera se ha ido a por tabaco. Abierto, limpio, sin decidir.', res:[[0,'']]},
  {id:'m11',    suf:'m11',      nombre:'Menor oncena',                i:[0,3,10,14,17],  t:33, g:[null,0,-2,0,0,-2],     txt:'Menor ancho, modal, de mirar por la ventanilla.'},
  {id:'sus4',   suf:'sus4',     nombre:'Suspendido de cuarta',        i:[0,5,7],         t:36, g:[null,0,2,2,3,0],       txt:'La cuarta quiere bajar a la tercera. Es el «amén» antes del «amén».', res:[[0,'']]},
  {id:'9sus4',  suf:'9sus4',    nombre:'Novena suspendida',           i:[0,5,7,10,14],   t:38, g:[null,0,0,0,0,0],       txt:'Dominante sin colmillos: empuja, pero con guante.', res:[[5,'maj7']]},
  {id:'7sus4',  suf:'7sus4',    nombre:'Séptima suspendida',          i:[0,5,7,10],      t:40, g:[null,0,2,0,3,0],       txt:'Promete resolver y se lo piensa.', res:[[0,'7'],[5,'']]},
  {id:'maj7s11',suf:'maj7♯11',  nombre:'Lidio (séptima mayor y ♯11)', i:[0,4,11,18],     t:42, g:[null,0,null,1,2,-1],   txt:'Flota. La cuarta aumentada levanta el acorde del suelo: banda sonora.'},
  {id:'madd9',  suf:'m(add9)',  nombre:'Menor con novena añadida',    i:[0,3,7,14],      t:46, g:[null,0,-2,-3,0,0],     txt:'La novena se pega a la tercera menor: un pellizco bonito.'},
  {id:'m6',     suf:'m6',       nombre:'Menor con sexta mayor',       i:[0,3,7,9],       t:48, g:[null,0,-2,-1,-2,0],    txt:'Menor con una luz rara dentro (la sexta mayor forma tritono con la tercera). Tango, bolero, cine negro.'},
  {id:'9',      suf:'9',        nombre:'Novena (dominante)',          i:[0,4,7,10,14],   t:52, g:[null,0,-1,0,0,null],   txt:'El acorde del funk: tensión que baila en vez de resolver.', res:[[5,'maj7']]},
  {id:'13',     suf:'13',       nombre:'Séptima con sexta (trecena)', i:[0,4,10,14,21],  t:54, g:[null,0,-1,0,0,2],      txt:'Dominante con sonrisa: la sexta arriba lo vuelve elegante.', res:[[5,'maj7']]},
  {id:'7',      suf:'7',        nombre:'Séptima (dominante)',         i:[0,4,7,10],      t:60, g:[null,0,2,0,2,0],       txt:'Tercera y séptima forman un tritono: el motor de la música tonal. Pide caer una quinta.', res:[[5,'']]},
  {id:'mMaj7',  suf:'m(maj7)',  nombre:'Menor con séptima mayor',     i:[0,3,7,11],      t:62, g:[null,0,2,1,1,0],       txt:'Pena con un cuchillo de luz. El primer acorde de muchas pelis de espías.', res:[[0,'m7']]},
  {id:'m7b5',   suf:'m7♭5',     nombre:'Semidisminuido',              i:[0,3,6,10],      t:64, g:[null,0,1,0,1,null],    txt:'El «dos» del modo menor: abre una puerta hacia la sombra.', res:[[5,'7b9'],[10,'m']]},
  {id:'aug',    suf:'aum',      nombre:'Aumentado',                   i:[0,4,8],         t:66, g:[null,0,-1,-2,-2,null], txt:'Un mayor que se ha estirado de más. No sabe dónde está el suelo.', res:[[5,'']]},
  {id:'7sus4b9',suf:'7sus4♭9',  nombre:'Frigio (sus con ♭9)',         i:[0,5,10,13],     t:68, g:[null,0,0,0,-1,null],   txt:'Olor a sur: la segunda menor encima del bajo. Flamenco y jazz modal.', res:[[5,'m']]},
  {id:'dim',    suf:'dim',      nombre:'Disminuido',                  i:[0,3,6],         t:70, g:[null,0,1,2,1,null],    txt:'Dos terceras menores apiladas. Estrecho, inquieto.', res:[[1,'']]},
  {id:'7s11',   suf:'7♯11',     nombre:'Séptima con ♯11',             i:[0,4,10,18],     t:72, g:[null,0,-1,0,null,-1],  txt:'Dos tritonos a la vez. Resuelve bajando medio tono (sustituto tritonal).', res:[[11,'maj7']]},
  {id:'maj7s5', suf:'maj7♯5',   nombre:'Mayor séptima con quinta aumentada', i:[0,4,8,11], t:74, g:[null,0,null,1,2,1],  txt:'Brillante y torcido. Un amanecer con resaca.', res:[[0,'6']]},
  {id:'7s5',    suf:'7♭13',     nombre:'Séptima con trecena bemol (7♯5)', i:[0,4,10,20], t:76, g:[null,0,null,0,2,1],    txt:'La trecena bemol tira hacia abajo: dominante que va a menor.', res:[[5,'m']]},
  {id:'7s9',    suf:'7♯9',      nombre:'Mayor y menor a la vez (7♯9)',i:[0,4,10,15],     t:78, g:[null,0,-1,0,1,null],   txt:'Lleva la tercera mayor y la menor chocando. El acorde de Hendrix: sucio y con hambre.', res:[[5,'m7']]},
  {id:'dim7',   suf:'dim7',     nombre:'Séptima disminuida',          i:[0,3,6,9],       t:80, g:[null,0,1,-1,1,null],   txt:'Todo terceras menores: simétrico, sin centro. El susto del cine mudo.', res:[[1,'m']]},
  {id:'7b9',    suf:'7♭9',      nombre:'Séptima con novena bemol',    i:[0,4,10,13],     t:86, g:[null,0,-1,0,-1,null],  txt:'La novena bemol muerde a la fundamental. Dominante de bolero, tango y copla.', res:[[5,'m']]},
  {id:'13b9',   suf:'13♭9',     nombre:'Trecena con novena bemol',    i:[0,4,10,13,21],  t:88, g:[null,0,-1,0,-1,2],     txt:'Arriba dulce, abajo ácido. Tensión de big band.', res:[[5,'maj7']]},
  {id:'7alt',   suf:'7alt',     nombre:'Alterado (♯9 y ♭13)',         i:[0,4,10,15,20],  t:94, g:[null,0,-1,0,1,1],      txt:'Todo lo que se puede torcer, torcido. Solo se aguanta porque sabes que resuelve.', res:[[5,'m7']]},
  {id:'7b9b13', suf:'7♭9♭13',   nombre:'Séptima con ♭9 y ♭13',        i:[0,4,10,13,20],  t:97, g:[null,0,-1,0,-1,1],     txt:'El más caliente del mapa: tres notas a medio tono de donde quieren estar.', res:[[5,'m']]}
];
const POR_ID = {}; CALIDADES.forEach(c => POR_ID[c.id] = c);

function zonaDe(t){ let z = ZONAS[0]; ZONAS.forEach(x => { if(t >= x.de) z = x; }); return z; }

/* color de la temperatura: del azul frío al rojo oscuro, pasando por los colores de la marca */
const PARADAS = [[0,[27,40,69]],[18,[70,116,140]],[36,[214,214,184]],[52,[245,183,0]],[68,[232,105,79]],[84,[212,38,26]],[100,[112,14,10]]];
function color(t){
  t = Math.max(0, Math.min(100, t));
  for(let k = 1; k < PARADAS.length; k++){
    const [a, ca] = PARADAS[k-1], [b, cb] = PARADAS[k];
    if(t <= b){ const p = (t - a) / (b - a); return 'rgb(' + ca.map((v, j) => Math.round(v + (cb[j] - v) * p)).join(',') + ')'; }
  }
  return 'rgb(112,14,10)';
}
function tinta(t){ // texto legible encima del color
  const m = color(t).match(/\d+/g).map(Number);
  return (m[0] * .299 + m[1] * .587 + m[2] * .114) > 150 ? '#17140f' : '#fff4e4';
}

const nombre = (pc, id, en) => { const suf = POR_ID[id] ? POR_ID[id].suf : id; return (en ? NOTAS_EN : NOTAS)[((pc % 12) + 12) % 12] + (!en && suf ? '\u202f' : '') + suf; };
/* notas MIDI del acorde con la fundamental entre Do3 y Si3 */
function notas(pc, id){ const c = POR_ID[id] || POR_ID['']; return c.i.map(x => 48 + pc + x); }

/* guitarra: trastes reales de la 6ª a la 1ª cuerda (null = no suena) */
const AFINACION = [40,45,50,55,59,64];
function guitarra(pc, id){
  const c = POR_ID[id]; if(!c || !c.g) return null;
  let r = ((pc - 9) % 12 + 12) % 12;
  const hacer = r0 => c.g.map(x => x == null ? null : r0 + x);
  let tr = hacer(r);
  if(tr.some(x => x != null && x < 0)){ r += 12; tr = hacer(r); }
  else if(r === 0 && tr.filter(x => x != null).some(x => x > 4)){ r = 12; tr = hacer(r); }
  return tr;
}
function svgGuitarra(pc, id){
  const tr = guitarra(pc, id); if(!tr) return '';
  const pisados = tr.filter(x => x != null && x > 0);
  const min = pisados.length ? Math.min(...pisados) : 1, max = pisados.length ? Math.max(...pisados) : 1;
  const ini = max <= 5 ? 1 : min, filas = Math.max(5, max - ini + 1);
  const x0 = 34, y0 = 34, dx = 24, dy = 28, w = x0 + dx * 5 + 30, h = y0 + dy * filas + 16;
  const r = ((pc - 9) % 12 + 12) % 12;
  let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Postura de guitarra: ${tr.map(x => x == null ? 'x' : x).join(' ')}">`;
  s += `<rect x="${x0}" y="${y0 - (ini === 1 ? 5 : 1)}" width="${dx * 5}" height="${ini === 1 ? 5 : 1.5}" fill="#17140f"/>`;
  for(let f = 0; f <= filas; f++) s += `<line x1="${x0}" y1="${y0 + dy * f}" x2="${x0 + dx * 5}" y2="${y0 + dy * f}" stroke="#17140f" stroke-width="1.2"/>`;
  for(let c = 0; c < 6; c++) s += `<line x1="${x0 + dx * c}" y1="${y0}" x2="${x0 + dx * c}" y2="${y0 + dy * filas}" stroke="#17140f" stroke-width="${1.9 - c * .22}"/>`;
  if(ini > 1) s += `<text x="${x0 - 12}" y="${y0 + dy * .5 + 4}" text-anchor="end" font-family="Courier Prime,monospace" font-weight="700" font-size="12" fill="#17140f">${ini}</text>`;
  tr.forEach((t, c) => {
    const x = x0 + dx * c;
    if(t == null) s += `<text x="${x}" y="${y0 - 12}" text-anchor="middle" font-family="Courier Prime,monospace" font-weight="700" font-size="13" fill="#17140f">×</text>`;
    else if(t === 0) s += `<circle cx="${x}" cy="${y0 - 16}" r="5" fill="none" stroke="#17140f" stroke-width="1.6"/>`;
    else {
      const esFund = ((AFINACION[c] + t) % 12) === ((pc % 12) + 12) % 12;
      s += `<circle cx="${x}" cy="${y0 + dy * (t - ini) + dy / 2}" r="8.5" fill="${esFund ? '#d4261a' : '#17140f'}"/>`;
    }
  });
  s += `</svg>`;
  return s;
}

/* piano: tres octavas desde Do3, con las notas del acorde marcadas */
function svgPiano(midis, fundamental){
  const BL = [0,2,4,5,7,9,11], NG = {1:0, 3:1, 6:3, 8:4, 10:5}, W = 20, H = 84, n = 21, base = 48;
  const set = new Set(midis);
  let s = `<svg viewBox="0 0 ${n * W + 2} ${H + 2}" role="img" aria-label="Teclado con las notas del acorde">`;
  for(let k = 0; k < n; k++){
    const m = base + Math.floor(k / 7) * 12 + BL[k % 7], on = set.has(m), f = on && m % 12 === fundamental % 12;
    s += `<rect x="${1 + k * W}" y="1" width="${W}" height="${H}" fill="${on ? (f ? '#d4261a' : '#F5B700') : '#fffaf0'}" stroke="#17140f" stroke-width="1.2"/>`;
  }
  for(let o = 0; o < 3; o++) Object.keys(NG).forEach(pc => {
    const m = base + o * 12 + +pc, on = set.has(m), f = on && m % 12 === fundamental % 12;
    s += `<rect x="${1 + (o * 7 + NG[pc] + 1) * W - 6.5}" y="1" width="13" height="${H * .6}" fill="${on ? (f ? '#d4261a' : '#F5B700') : '#17140f'}" stroke="#17140f" stroke-width="1.2"/>`;
  });
  return s + `</svg>`;
}

/* suena el acorde: bajo + notas, rasgueado suave */
function tocar(ctx, dest, pc, id, t, dur, inst){
  const S = window.LabSonido; if(!S) return;
  t = t == null ? ctx.currentTime + .02 : t; dur = dur || 1.8;
  S.voz(ctx, dest, 'bajo', 36 + pc, t, dur, .55);
  notas(pc, id).forEach((m, k) => S.voz(ctx, dest, inst || 'teclas', m, t + k * .028, dur - k * .028, .62));
}

window.LabAcordes = {NOTAS, NOTAS_EN, ZONAS, CALIDADES, POR_ID, zonaDe, color, tinta, nombre, notas, guitarra, svgGuitarra, svgPiano, tocar, AFINACION};
})();
