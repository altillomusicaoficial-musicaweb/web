(function(){
'use strict';
const $=id=>document.getElementById(id), E=LabEnvios, S=LabSonido;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const reloj=s=>{const d=Math.round(s*10);return Math.floor(d/600)+':'+(d%600/10).toFixed(1).padStart(4,'0');};
const nombre=m=>guia().nombre(m,true);
const pantalla=$('screen'),ctx=pantalla.getContext('2d',{alpha:false});
let clips=[],notas=[],pistas=[],t=0,indice=0,oct=4,seleccion=null,silencioVideo=false;
let ac,voz,fondo,ambiente,bus,destino,analizador,play=false,grabando=false,exportando=false;
const fuentes=new Map();
let cuadro=0,cero=0,activo=-1,sesion=0,recorder=null,urlFinal=null,ocupado=false;
let guardando,version=0,pila=[],interpretacion=new Map(),eventos=[],programadas=new Set();
const esDemo=()=>!clips.length;
let formato='horizontal',ampliacion=1,gesto=null,pruebaVista=null,referencia=0;
const tramo=()=>esDemo()?total():Math.max(total(),Math.min(referencia,total()*3))*1.09;
const formatos={horizontal:[1280,720],vertical:[720,1280],cuadrado:[900,900]};
const orientacion=c=>c?.medio.video.videoHeight>c?.medio.video.videoWidth?'vertical':'horizontal';
const ritmo=c=>c.vel||1;
const largo=c=>(c.fin-c.ini)/ritmo(c);
const original=(c,segundo)=>clamp(c.ini+segundo*ritmo(c),c.ini,c.fin-.001);
const velocidadTxt=c=>(+ritmo(c).toFixed(3)).toLocaleString('es-ES')+'×';
const segundos=n=>n.toFixed(2).replace('.',',')+' s';
const total=()=>esDemo()?12:clips.reduce((a,c)=>a+largo(c),0);
const inicio=i=>clips.slice(0,i).reduce((a,c)=>a+largo(c),0);
const clipEn=s=>{
  if(esDemo())return 0;
  let p=0;
  for(let i=0;i<clips.length;i++){p+=largo(clips[i]);if(s<p-.0001)return i;}
  return clips.length-1;
};
function mensaje(txt){
  $('toast').hidden=false;$('toast').textContent=txt;
  clearTimeout(mensaje.timer);mensaje.timer=setTimeout(()=>$('toast').hidden=true,4600);
}
function boton(label,fn,disabled=false){
  const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.onclick=fn;return b;
}
function numero(label,value,min,max,fn){
  const l=document.createElement('label'),input=document.createElement('input');
  l.textContent=label;Object.assign(input,{type:'number',step:.01,value:+value.toFixed(2),min,max});
  input.onchange=()=>{if(input.value!=='')fn(clamp(+input.value,min,max));else input.value=value;};
  l.appendChild(input);return l;
}
function historial(){
  pila.push({clips:clips.map(c=>({...c})),notas:notas.map(n=>({...n})),pistas:pistas.map(p=>({...p})),silencioVideo,indice,t,formato,referencia,tonalidad:{...tonalidad}});
  if(pila.length>24)pila.shift();
  $('undo').disabled=false;
}
function guardar(){
  $('saveState').textContent='Guardando…';
  clearTimeout(guardando);
  const v=++version;
  guardando=setTimeout(()=>persistir(v),300);
}
async function persistir(v){
  guardando=null;
  const archivo={
    clips:clips.map(({medio,ini,fin,vel,zoom,x,y,mudo})=>({file:medio.file,ini,fin,vel,zoom,x,y,mudo})),formato,notas,silencioVideo,tonalidad:{...tonalidad},
    pistas:pistas.map(({file,nombre,origen,desde,vol,mudo,bucle})=>({file,nombre,origen,desde,vol,mudo,bucle})),
    niveles:['original','notesVol','baseVol'].map(k=>$(k).value)
  };
  try{
    await E.datos('proyecto',archivo);
    if(v===version)$('saveState').textContent='Borrador guardado en este navegador';
    return true;
  }catch{if(v===version)$('saveState').textContent='No hay espacio o permiso para guardar. Exporta antes de cerrar.';}
}
function limpiarMedios(){
  const usados=new Set([clips,...pila.map(p=>p.clips)].flat().map(c=>c.medio));
  for(const medio of medios.values())if(!usados.has(medio)){
    medio.video.pause();medio.node?.disconnect();medio.video.removeAttribute('src');medio.video.load();
    URL.revokeObjectURL(medio.url);medios.delete(medio.file);
  }
}
function cambio(fn){
  if(ocupado||exportando)return;
  parar();historial();fn();seleccion=null;actualizar();guardar();limpiarMedios();
}
const medios=new Map();
async function leerClip(file){
  if(medios.has(file))return medios.get(file);
  const video=document.createElement('video'),url=URL.createObjectURL(file);
  video.playsInline=true;video.preload='auto';video.setAttribute('playsinline','');
  try{
    await new Promise((ok,no)=>{
      const timer=setTimeout(()=>no(Error('Carga incompleta')),20000);
      video.onloadeddata=()=>{clearTimeout(timer);ok();};
      video.onerror=()=>{clearTimeout(timer);no(Error('Formato no compatible'));};
      video.src=url;video.load();
    });
    if(!Number.isFinite(video.duration)||video.duration<.1||!video.videoWidth)throw Error('Vídeo sin duración');
    const thumb=document.createElement('canvas');thumb.width=224;thumb.height=126;
    thumb.getContext('2d').drawImage(video,0,0,224,126);
    const medio={file,url,video,mini:thumb.toDataURL('image/jpeg',.65)};
    video.onseeked=()=>{if(!play&&(pruebaVista||clips[clipEn(t)])?.medio===medio)dibujar();};
    medios.set(file,medio);analizarVideo(medio);return medio;
  }catch(err){URL.revokeObjectURL(url);throw err;}
}
function bloquear(valor){
  ocupado=valor;
  document.querySelectorAll('main .desk,main .top,#incoming').forEach(el=>el.inert=valor);
}
async function agregar(files,donde=clips.length){
  if(!files.length||ocupado||exportando)return;
  parar();bloquear(true);
  const nuevos=[],errores=[];
  for(const file of files){
    $('saveState').textContent='Abriendo '+file.name+'…';
    try{const medio=await leerClip(file);nuevos.push({medio,ini:0,fin:medio.video.duration});}
    catch{errores.push(file.name);}
  }
  bloquear(false);
  if(nuevos.length)cambio(()=>{
    if(esDemo())formato=orientacion(nuevos[0]);
    indice=donde;t=inicio(indice);clips.splice(indice,0,...nuevos);
  });
  if(errores.length){
    mensaje('No se pudo abrir '+errores.join(', ')+'. Prueba con un MP4 en H.264.');
    if(!nuevos.length)$('saveState').textContent='No se ha cambiado el montaje.';
  }
}
function dibujar(){
  if(esDemo()){paisaje(ctx,t);return;}
  const c=pruebaVista||clips[clipEn(t)],v=c.medio.video;
  if(v.readyState<2||!v.videoWidth)return;
  const w=pantalla.width,h=pantalla.height;
  const {x,y,ancho,alto}=encuadre(c);
  ctx.fillStyle='#101116';ctx.fillRect(0,0,w,h);
  ctx.drawImage(v,x,y,ancho,alto);
}
function posicion(){
  if(play&&indice!==clipEn(t)){indice=clipEn(t);editar();}
  $('seek').value=t;$('now').textContent=reloj(t);
  $('needle').style.left='min(calc(100% - 3px), '+(100*t/tramo())+'%)';
  moverCursor();
  if(play&&ampliacion>1)seguir(t);
  $('badge').textContent=grabando?'Grabando notas':esDemo()?'Escena de práctica':'Plano '+(clipEn(t)+1)+' de '+clips.length;
  if(exportando)$('progress').value=t/total();
}
function buscar(s){
  parar();t=clamp(s,0,total());indice=clipEn(t);
  if(!esDemo()){
    const c=clips[indice],objetivo=original(c,t-inicio(indice));
    if(Math.abs(c.medio.video.currentTime-objetivo)>.001)c.medio.video.currentTime=objetivo;
  }
  dibujar();posicion();editar();
}
function nivel(){
  if(!ac)return;
  const c=clips[activo>=0?activo:indice];
  ambiente.gain.setValueAtTime(silencioVideo||c?.mudo?0:+$('original').value,ac.currentTime);
  for(const [n,id] of [[voz,'notesVol'],[fondo,'baseVol']])n.gain.setValueAtTime(+$(id).value,ac.currentTime);
  for(const [p,f] of fuentes)f.gain.gain.setValueAtTime(p.mudo?0:p.vol,ac.currentTime);
}
function sonido(){
  if(!ac){
    ac=S.contexto();bus=ac.createDynamicsCompressor();bus.threshold.value=-8;bus.ratio.value=5;
    bus.connect(ac.destination);voz=ac.createGain();fondo=ac.createGain();ambiente=ac.createGain();
    [voz,fondo,ambiente].forEach(g=>g.connect(bus));nivel();
    if(ac.createAnalyser){
      analizador=ac.createAnalyser();analizador.fftSize=2048;analizador.connect(ambiente);
    }
  }
  if(ac.state!=='running')ac.resume().catch(()=>mensaje('Toca reproducir para activar el sonido.'));
  return ac;
}
function conectar(medio){
  if(!medio.node){medio.node=ac.createMediaElementSource(medio.video);medio.node.connect(analizador||ambiente);}
}
function apagar(){
  eventos.forEach(ev=>ev?.cortar());eventos=[];
  for(const {nodo,gain} of fuentes.values()){
    try{nodo.stop();}catch{}
    nodo.disconnect();gain.disconnect();
  }
  fuentes.clear();
}
function nuevaBase(){
  const ahora=ac.currentTime;
  for(const p of pistas){
    if(!p.buffer||p.desde>=total())continue;
    const salto=Math.max(0,t-p.desde);
    if(!p.bucle&&salto>=p.buffer.duration)continue;
    const nodo=ac.createBufferSource(),gain=ac.createGain();
    nodo.buffer=p.buffer;nodo.loop=p.bucle;gain.gain.value=p.mudo?0:p.vol;
    nodo.connect(gain);gain.connect(fondo);fuentes.set(p,{nodo,gain});
    nodo.start(ahora+Math.max(0,p.desde-t),salto%p.buffer.duration);
  }
}
function programar(desde){
  for(const n of notas){
    if(programadas.has(n)||n.t>t+.09)continue;
    programadas.add(n);
    const queda=n.d-Math.max(0,t-n.t);
    if(queda<=0||n.t<desde-.04&&n.inst==='bateria')continue;
    eventos.push(S.nota(ac,voz,n.inst,n.m,ac.currentTime+Math.max(0,n.t-t),queda,.78));
  }
}
function preparar(i){
  if(esDemo()){activo=0;cero=ac.currentTime-t;return;}
  activo=i;const c=clips[i],v=c.medio.video;
  conectar(c.medio);nivel();
  const objetivo=original(c,t-inicio(i));
  v.playbackRate=ritmo(c);
  if(Math.abs(v.currentTime-objetivo)>.003)v.currentTime=objetivo;
  const n=sesion;
  v.play().catch(()=>{if(n===sesion&&play){parar(false);mensaje('No se ha podido reproducir el vídeo. Prueba otro formato.');}});
}
function tick(){
  if(!play)return;
  if(esDemo())t=ac.currentTime-cero;
  else{
    const c=clips[activo],v=c.medio.video;
    if(v.error){parar();mensaje('No se puede leer este plano. Prueba otro formato.');return;}
    if(!v.seeking&&v.readyState>=2){
      t=inicio(activo)+clamp((v.currentTime-c.ini)/ritmo(c),0,largo(c));
      muestraEnVivo(c.medio);
    }
    if(v.ended||v.currentTime>=c.fin-.003&&!v.seeking){
      v.pause();t=inicio(activo+1);
      if(activo+1<clips.length)preparar(activo+1);
    }
    // El reloj del plano manda. Si el decodificador se retrasa, recoloca el audio.
    if(Math.abs(ac.currentTime-cero-t)>.12){
      apagar();programadas.clear();cero=ac.currentTime-t;nuevaBase();
    }
  }
  if(t>=total()-.001){t=total();dibujar();posicion();parar(true);return;}
  programar(t);dibujar();posicion();
  cuadro=requestAnimationFrame(tick);
}
function empezar(grabar=false){
  if(play||gesto||ocupado&&!exportando)return;
  pruebaVista=null;
  sonido();
  if(t>=total()-.04){t=0;indice=0;}
  if(grabar)historial();
  grabando=grabar;play=true;sesion++;programadas.clear();
  cero=ac.currentTime-t;
  try{preparar(clipEn(t));nuevaBase();programar(t);}
  catch{parar();mensaje('No se puede activar el audio del vídeo en este navegador.');return;}
  mandos();cuadro=requestAnimationFrame(tick);
}
function parar(completo=false){
  if(!play)return;
  sesion++;cancelAnimationFrame(cuadro);
  if(activo>=0)clips[activo]?.medio.video.pause();
  for(const id of [...interpretacion.keys()])soltar(id);
  play=false;apagar();activo=-1;indice=clipEn(t);editar();
  if(grabando){grabando=false;seleccion=null;partitura();guardar();}
  mandos();posicion();
  if(exportando)finalizar(completo);
}
function mandos(){
  $('play').textContent=play?'Ⅱ':'▶';$('play').setAttribute('aria-label',play?'Pausar':'Reproducir');
  $('record').innerHTML=grabando?'<i></i> Terminar':'<i></i> Grabar notas';
  $('record').setAttribute('aria-pressed',grabando);
  guiaEditor();
  $('undo').disabled=!pila.length;
  $('send').disabled=!notas.length||grabando;
}


function actualizar(){
  pruebaVista=null;
  if(esDemo()){formato='horizontal';ampliacion=1;referencia=0;}
  [pantalla.width,pantalla.height]=formatos[formato];
  $('format').value=formato;
  $('framing').hidden=$('tools').hidden=esDemo();
  pantalla.classList.toggle('movable',!esDemo());
  $('seek').max=total();$('length').textContent=reloj(total());
  $('shots').replaceChildren();
  $('baseVol').disabled=!pistas.length;
  $('original').disabled=esDemo();
  const planos=esDemo()?[{ini:0,fin:12}]:clips;
  for(const [i,c] of planos.entries()){
    const txt=(i+1)+' · '+(c.medio?.file.name||'Últimas luces')+' · '+reloj(largo(c));
    const b=boton('',e=>{if(!e?.detail||esDemo())elegirPlano(i);});b.title=txt;
    b.setAttribute('aria-label',txt);b.dataset.index=i;
    const nombre=document.createElement('b'),duracion=document.createElement('small');
    nombre.textContent=(i+1)+' · '+(c.medio?.file.name||'Últimas luces');
    duracion.textContent=reloj(largo(c))+(ritmo(c)===1?'':' · '+velocidadTxt(c));
    b.append(nombre,duracion);
    if(!c.medio)b.classList.add('demo');
    else for(const borde of ['ini','fin']){
      const asa=document.createElement('span');asa.className='grip';asa.dataset.edge=borde;
      asa.setAttribute('aria-hidden','true');
      asa.title=borde==='ini'?'Arrastra para cambiar el inicio':'Arrastra para cambiar el final';
      b.append(asa);
    }
    b.style.width=(100*largo(c)/tramo())+'%';
    b.style.backgroundImage=c.medio?'linear-gradient(#12182077,#111828ad),url('+c.medio.mini+')':'linear-gradient(110deg,#352841,#aa5356,#755661,#283347)';
    $('shots').appendChild(b);
  }
  regla();buscar(t);seguir(t);partitura();mandos();pintarAudio();
}
function editar(){
  const caja=$('editing');caja.replaceChildren();
  [...$('shots').children].forEach((el,i)=>el.setAttribute('aria-pressed',i===indice));
  $('hint').textContent=esDemo()?'Prueba con el paisaje o añade vídeos de tu galería. El primer vídeo sustituye al paisaje.':
    'Al estirar más allá del vídeo original se aplica cámara lenta. La música mantiene su posición. Toca una nota para editarla.';
  if(notas.some(n=>n.t>=total()))$('hint').textContent+=' Hay notas fuera del montaje. Se conservan, pero no se oyen en el vídeo.';
  if(esDemo())return;
  const c=clips[indice],d=c.medio.video.duration;
  estadoSilencio();
  const lista=document.createElement('select');lista.setAttribute('aria-label','Plano a editar');
  clips.forEach((v,i)=>lista.add(new Option((i+1)+' · '+v.medio.file.name,i)));
  lista.value=indice;lista.onchange=()=>elegirPlano(+lista.value);
  controlVista(c);
  const velocidad=document.createElement('label'),selector=document.createElement('select');
  velocidad.textContent='Velocidad';
  for(const vel of [...new Set([.25,.5,.75,1,1.25,1.5,2,3,4,ritmo(c)])].sort((a,b)=>a-b)){
    selector.add(new Option(velocidadTxt({vel}),vel));
  }
  selector.value=ritmo(c);selector.onchange=()=>cambio(()=>{fijarEscala();c.vel=+selector.value;t=inicio(indice);});
  velocidad.append(selector);
  function mover(paso){
    cambio(()=>{clips.splice(indice,1);indice+=paso;clips.splice(indice,0,c);t=inicio(indice);});
  }
  caja.append(lista,
    numero('Inicio (s)',c.ini,0,c.fin-.09,v=>cambio(()=>{fijarEscala();c.ini=v;t=inicio(indice);})),
    numero('Fin (s)',c.fin,c.ini+.09,d,v=>cambio(()=>{fijarEscala();c.fin=v;t=inicio(indice)+largo(c)-.02;})),
    numero('Duración (s)',largo(c),.09/ritmo(c),(d-c.ini)*4,v=>cambio(()=>{
      fijarEscala();
      Object.assign(c,ajustarBorde(c,'fin',v));t=inicio(indice);
    })),
    velocidad,
    boton('Antes',()=>mover(-1),indice===0),
    boton('Después',()=>mover(1),indice===clips.length-1),
    boton('Dividir',()=>{
      parar();const i=clipEn(t),plano=clips[i],corte=original(plano,t-inicio(i));
      if(Math.min(corte-plano.ini,plano.fin-corte)<.1||Math.min(t-inicio(i),inicio(i+1)-t)<.1)return mensaje('Sitúate dentro del plano, a más de una décima del borde.');
      cambio(()=>{clips.splice(i,1,{...plano,fin:corte},{...plano,ini:corte});});
    }),
    boton('Quitar plano',()=>cambio(()=>{clips.splice(indice,1);t=inicio(Math.max(0,Math.min(indice,clips.length-1)));})));
}
/* Edición de vídeo. Los tiempos de la regla son segundos del montaje.
   ini y fin siempre se refieren al archivo original. */
const visorTiempo=$('scroll'),pista=$('shots'),fantasma=$('ghost'),linea=$('dropLine');
const ayudaArrastre='Arrastra el centro para mover el plano y los bordes para cambiar su duración.';
function fijarEscala(){referencia=tramo()/1.09;}
function ajustarBorde(c,borde,duracion){
  const fin=borde==='fin',maximo=fin?c.medio.video.duration-c.ini:c.fin;
  const objetivo=clamp(duracion,.09/ritmo(c),maximo*4);
  const metraje=Math.min(maximo,objetivo*ritmo(c));
  const vel=clamp(metraje/objetivo,.25,4);
  return {...c,ini:fin?c.ini:Math.max(0,c.fin-metraje),fin:fin?Math.min(c.medio.video.duration,c.ini+metraje):c.fin,
    vel:Math.abs(vel-ritmo(c))<1e-8?ritmo(c):vel};
}
function encuadre(c){
  const w=pantalla.width,h=pantalla.height,v=c.medio.video;
  const factor=Math.min(w/v.videoWidth,h/v.videoHeight)*(c.zoom||1);
  const ancho=v.videoWidth*factor,alto=v.videoHeight*factor;
  // Mantener al menos un cuarto del lado menor dentro del lienzo.
  const margenX=Math.min(w,ancho)/4,margenY=Math.min(h,alto)/4;
  const x=clamp((w-ancho)/2+(c.x||0)*w,margenX-ancho,w-margenX);
  const y=clamp((h-alto)/2+(c.y||0)*h,margenY-alto,h-margenY);
  return {x,y,ancho,alto};
}
function controlVista(c){
  const valor=Math.round((c.zoom||1)*100);
  $('scale').value=valor;$('scaleValue').textContent=valor+' %';
}
function aplicarVista(c){
  const n=encuadre(c);
  c.x=(n.x+n.ancho/2)/pantalla.width-.5;
  c.y=(n.y+n.alto/2)/pantalla.height-.5;
  pruebaVista=null;
  cambio(()=>Object.assign(clips[indice],{zoom:c.zoom||1,x:c.x,y:c.y}));
}
$('scale').oninput=e=>{
  if(esDemo()||gesto)return;
  const zoom=+e.target.value/100;parar();
  pruebaVista={...clips[indice],zoom};
  controlVista(pruebaVista);dibujar();
};
$('scale').onchange=()=>{
  if(pruebaVista&&!gesto)aplicarVista(pruebaVista);
};
$('fitImage').onclick=()=>{
  parar();if(!esDemo())aplicarVista({...clips[indice],zoom:1,x:0,y:0});
};
$('fillImage').onclick=()=>{
  parar();if(esDemo())return;
  const c=clips[indice],v=c.medio.video,a=pantalla.width/v.videoWidth,b=pantalla.height/v.videoHeight;
  aplicarVista({...c,zoom:Math.min(6,Math.max(a,b)/Math.min(a,b)),x:0,y:0});
};
$('format').onchange=e=>{
  const elegido=e.target.value;
  if(Object.hasOwn(formatos,elegido))cambio(()=>{formato=elegido;});
};
function regla(){
  const s=tramo(),ancho=visorTiempo.clientWidth*ampliacion;
  $('timeline').style.width=100*ampliacion+'%';
  $('zoomLabel').textContent=(+ampliacion.toFixed(1))+'×';
  $('zoomOut').disabled=ampliacion<=1;$('zoomIn').disabled=ampliacion>=maxZoom();
  const r=$('ruler');r.replaceChildren();
  $('dragInfo').textContent=clips.length===1?'Tira de los bordes amarillos para acortar o alargar el vídeo.':ayudaArrastre;
  if(!ancho)return;
  const minimo=80*s/ancho,unidad=10**Math.floor(Math.log10(minimo));
  const paso=unidad*[1,2,5,10].find(i=>unidad*i>=minimo);
  r.style.setProperty('--tick',100*paso/(5*s)+'%');
  // Dibujar solo las marcas cercanas a la zona visible, también con mucho zoom.
  const a=Math.max(0,Math.floor(visorTiempo.scrollLeft*s/ancho/paso)-2);
  const b=Math.min(Math.ceil(s/paso),Math.ceil((visorTiempo.scrollLeft+visorTiempo.clientWidth)*s/ancho/paso)+2);
  for(let k=a;k<b;k++){
    const marca=document.createElement('span');
    marca.textContent=paso<.1?segundos(k*paso):reloj(k*paso);
    marca.style.left=100*k*paso/s+'%';r.append(marca);
  }
}
function maxZoom(){return Math.max(1,Math.min(4096,Math.ceil(tramo()*10),Math.floor(2000000/Math.max(visorTiempo.clientWidth,1))));}
function seguir(seg){
  if(ampliacion===1){visorTiempo.scrollLeft=0;return;}
  const w=visorTiempo.clientWidth,px=w*ampliacion*seg/tramo();
  if(px<visorTiempo.scrollLeft+5||px>visorTiempo.scrollLeft+w-5)visorTiempo.scrollLeft=Math.max(0,px-w*.2);
}
function ampliar(n,centro=t){
  ampliacion=clamp(n,1,maxZoom());
  regla();
  visorTiempo.scrollLeft=Math.max(0,visorTiempo.clientWidth*(ampliacion*centro/tramo()-.5));regla();pintarOndas();
}
$('zoomIn').onclick=()=>ampliar(ampliacion*2);
$('zoomOut').onclick=()=>ampliar(ampliacion/2);
$('zoomFit').onclick=()=>{referencia=0;ampliacion=1;actualizar();};
function elegirPlano(i){
  buscar(inicio(i));if(esDemo())return;
  const w=visorTiempo.clientWidth;
  if(w>0&&w*ampliacion*largo(clips[i])/tramo()<80){
    ampliar(Math.ceil(150*tramo()/w/largo(clips[i])),t+largo(clips[i])/2);
  }else seguir(t);
}
visorTiempo.addEventListener('scroll',()=>{if(!gesto)regla();},{passive:true});
window.addEventListener('resize',()=>{if(!gesto){regla();seguir(t);pintarOndas();}});

/* Usar el mismo gesto con ratón, lápiz y dedo. La propuesta es temporal
   hasta soltar, de modo que Cancelar y Deshacer no pierdan fotogramas. */
function puntuar(e){
  const r=$('ruler').getBoundingClientRect();
  buscar((e.clientX-r.left)*tramo()/r.width);
}
function iniciarGesto(e,tipo,i=indice,boton=null){
  if(e.button>0||e.isPrimary===false||gesto||ocupado||exportando||grabando)return;
  if(esDemo()&&tipo!=='regla')return;
  e.preventDefault();parar();pruebaVista=null;
  const origen=e.currentTarget,rect=pista.getBoundingClientRect();
  const g=gesto={tipo,i:tipo==='imagen'?indice:i,x:e.clientX,y:e.clientY,id:e.pointerId,
    origen,boton,rect,px:rect.width/tramo(),scroll:visorTiempo.scrollLeft,inicial:t,
    desplazado:false,extra:0,salto:0};
  g.c=clips[g.i];
  origen.setPointerCapture(e.pointerId);
  if(tipo==='regla'){puntuar(e);return;}
  if(tipo==='imagen'){
    const r=pantalla.getBoundingClientRect();
    g.factor=Math.min(r.width/pantalla.width,r.height/pantalla.height);
    return;
  }
  g.desde=inicio(i);g.hasta=g.desde+largo(g.c);
  g.destino=i;
  [...pista.children].forEach((el,n)=>el.setAttribute('aria-pressed',n===i));
}
pista.onpointerdown=e=>{
  const b=e.target.closest('button');
  if(b)iniciarGesto(e,e.target.dataset.edge||'mover',+b.dataset.index,b);
};
$('ruler').onpointerdown=e=>iniciarGesto(e,'regla');
pantalla.onpointerdown=e=>iniciarGesto(e,'imagen');
function actualizarGesto(g){
  const dx=g.ultimoX-g.x+visorTiempo.scrollLeft-g.scroll+g.extra;
  if(g.tipo==='imagen'){
    pruebaVista={...g.c,x:(g.c.x||0)+dx/(pantalla.width*g.factor),
        y:(g.c.y||0)+(g.ultimoY-g.y)/(pantalla.height*g.factor)};
    dibujar();return;
  }
  const mover=g.tipo==='mover',delta=dx/g.px;
  g.boton.classList.add('origin');$('editPanel').classList.add('dragging');
  fantasma.hidden=false;fantasma.classList.toggle('move',mover);
  fantasma.style.backgroundImage=g.boton.style.backgroundImage;
  if(mover){
    const puntero=(g.x-g.rect.left+dx)/g.px;
    g.destino=clipEn(clamp(puntero,0,total()));
    const marca=inicio(g.destino+(g.destino>g.i?1:0));
    linea.hidden=g.destino===g.i;
    linea.style.left=Math.max(0,marca*g.px-2)+'px';
    fantasma.style.left=(g.desde*g.px+dx)+'px';
    fantasma.style.width=largo(g.c)*g.px+'px';
    $('dragInfo').textContent='Plano '+(g.i+1)+' → posición '+(g.destino+1)+' de '+clips.length;
    return;
  }
  const fin=g.tipo==='fin',c=ajustarBorde(g.c,g.tipo,largo(g.c)+(fin?delta:-delta));
  g.propuesta=c;
  const inicioVisual=fin?g.desde:g.hasta-largo(c);
  fantasma.style.left=inicioVisual*g.px+'px';
  fantasma.style.width=largo(c)*g.px+'px';
  linea.hidden=false;
  linea.style.left=clamp((fin?g.desde+largo(c):inicioVisual)*g.px-2,0,g.rect.width-4)+'px';
  $('dragInfo').textContent='Plano '+(g.i+1)+' · '+segundos(largo(c))+' · '+velocidadTxt(c)+(ritmo(c)<1?' · Cámara lenta':'');
  pruebaVista=c;
  const v=c.medio.video;
  const segundo=fin?Math.max(c.ini,c.fin-.025):c.ini;
  if(Math.abs(v.currentTime-segundo)>.001)v.currentTime=segundo;
  $('badge').textContent=(fin?'Fin':'Inicio')+' · '+reloj(segundo);dibujar();
}
function avanzarBorde(g,ahora){
  if(gesto!==g)return;
  g.salto=0;
  const r=visorTiempo.getBoundingClientRect();
  const direccion=g.ultimoX>r.right-12?1:g.ultimoX<r.left+12?-1:0;
  if(!direccion){g.reloj=0;return;}
  // Desplazamiento progresivo al arrastrar hasta el extremo de la pantalla.
  const dt=g.reloj?clamp(ahora-g.reloj,0,50):0;g.reloj=ahora;
  const antes=visorTiempo.scrollLeft;
  visorTiempo.scrollLeft+=direccion*dt*.36;
  if(antes===visorTiempo.scrollLeft){
    if((direccion===1&&g.tipo==='fin')||(direccion===-1&&g.tipo==='ini')){
      if(ahora-g.arranque>350)g.extra+=direccion*dt*.12;
    }else return;
  }
  actualizarGesto(g);
  g.salto=requestAnimationFrame(ms=>avanzarBorde(g,ms));
}
function moverGesto(e){
  const g=gesto;if(!g||g.id!==e.pointerId)return;
  if(g.tipo==='regla'){puntuar(e);return;}
  g.ultimoX=e.clientX;g.ultimoY=e.clientY;
  if(!g.desplazado){
    if(Math.hypot(g.ultimoX-g.x,g.tipo==='imagen'?g.ultimoY-g.y:0)<4)return;
    g.desplazado=true;g.arranque=performance.now();
  }
  actualizarGesto(g);
  if(g.tipo!=='imagen'&&!g.salto)g.salto=requestAnimationFrame(ms=>avanzarBorde(g,ms));
}
function finalizarGesto(e,cancelado=false){
  const g=gesto;
  if(!g||e&&g.id!==e.pointerId)return;
  if(!cancelado&&e&&g.tipo!=='regla')moverGesto(e);
  gesto=null;cancelAnimationFrame(g.salto);
  if(g.origen.hasPointerCapture?.(g.id))g.origen.releasePointerCapture(g.id);
  g.boton?.classList.remove('origin');$('editPanel').classList.remove('dragging');
  fantasma.hidden=linea.hidden=true;
  const vista=pruebaVista;pruebaVista=null;
  if(cancelado){buscar(g.inicial);regla();return;}
  if(g.tipo==='regla')return;
  if(g.tipo==='imagen'){if(g.desplazado&&vista)aplicarVista(vista);return;}
  if(!g.desplazado){elegirPlano(g.i);return;}
  if(g.tipo==='mover'){
    if(g.destino===g.i){elegirPlano(g.i);regla();return;}
    cambio(()=>{
      clips.splice(g.i,1);clips.splice(g.destino,0,g.c);t=inicio(g.destino);
    });
  }else if(g.propuesta){
    cambio(()=>{
      fijarEscala();clips[g.i]=g.propuesta;
      t=inicio(g.i)+(g.tipo==='fin'?Math.max(0,largo(g.propuesta)-.035):0);
    });
  }
}
window.addEventListener('pointermove',moverGesto);
window.addEventListener('pointerup',e=>finalizarGesto(e));
window.addEventListener('pointercancel',e=>finalizarGesto(e,true));
window.addEventListener('lostpointercapture',e=>finalizarGesto(e,true));
window.addEventListener('blur',()=>finalizarGesto(null,true));
window.addEventListener('keydown',e=>{if(gesto&&e.key==='Escape')finalizarGesto(null,true);});
function puntoDeEntrada(e){
  const r=pista.getBoundingClientRect();
  if(esDemo()||e.clientY<r.top-30||e.clientY>r.bottom+20)return clips.length;
  const seg=(e.clientX-r.left)*tramo()/r.width,i=clipEn(seg);
  return i+(seg>inicio(i)+largo(clips[i])/2?1:0);
}
function limpiarArrastre(){
  $('editPanel').classList.remove('drop-files');
  if(!gesto){linea.hidden=true;$('dragInfo').textContent=ayudaArrastre;}
}
document.addEventListener('dragover',e=>{
  if(!e.dataTransfer?.types.includes('Files'))return;
  e.preventDefault();if(gesto||ocupado||exportando)return;
  e.dataTransfer.dropEffect='copy';$('editPanel').classList.add('drop-files');
  const i=puntoDeEntrada(e);
  $('dragInfo').textContent=Array.from(e.dataTransfer.items||[]).some(a=>a.type.startsWith('audio/'))?'Suelta el audio para añadirlo como pista':'Suelta los vídeos en la posición '+(i+1);
  linea.hidden=esDemo();linea.style.left=100*inicio(i)/tramo()+'%';
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)limpiarArrastre();});
document.addEventListener('drop',e=>{
  if(!e.dataTransfer?.files?.length)return;
  e.preventDefault();limpiarArrastre();
  if(gesto||ocupado||exportando)return;
  const files=Array.from(e.dataTransfer.files).filter(f=>!f.type.startsWith('audio/')&&(f.type.startsWith('video/')||/\.(mp4|mov|webm|m4v|ogv|avi|mkv)$/i.test(f.name)));
  const audios=Array.from(e.dataTransfer.files).filter(f=>!files.includes(f)&&(f.type.startsWith('audio/')||/\.(mp3|wav|m4a|flac|ogg|aac)$/i.test(f.name)));
  if(!files.length&&!audios.length)return mensaje('Suelta archivos de vídeo o audio.');
  agregar(files,puntoDeEntrada(e)).then(()=>{if(audios.length)importar(audios);});
});

/* Estudio integrado. Las notas del montaje están en segundos, incluso al cambiar el tempo. */
let tonalidad={tonica:0,escala:'mayor',soloEscala:false,tempo:96};
let vistaEditor=true, pagina=-1, alturas=[], ancla=60, celda=0, arrastreNota=null;
const guia=()=>S.escalas.crear(tonalidad.tonica,tonalidad.escala);
const pasoNota=()=>30/tonalidad.tempo;
const anchoPagina=()=>16*pasoNota();
const paginaActual=()=>Math.floor(Math.max(0,Math.min(t,total()-.000001))/anchoPagina()+1e-9);
const instrumentoActual=()=>$('instrument').value;
const visible=m=>!tonalidad.soloEscala||guia().conjunto.has(m%12);

function guiaEditor(){
  $('guide').textContent=vistaEditor?'Toca una casilla para escribir. Arrastra la nota para moverla o su borde para alargarla.':
    grabando?'Toca una nota o un acorde. Mantenlo pulsado para alargarlo.':'Pulsa «Grabar notas» y toca con la escena. Vuelve a grabar para sumar otra capa.';
}
function modoEditor(si){
  vistaEditor=si;
  $('verEditor').setAttribute('aria-pressed',si);
  $('verTeclado').setAttribute('aria-pressed',!si);
  $('editorMusical').hidden=!si;
  $('tecladoDirecto').hidden=si;
  guiaEditor();
  if(si)pintarEditor(true);
}
function recuperarTono(p={}){
  const g=S.escalas.crear(p.tonica,p.escala);
  tonalidad={tonica:g.raiz,escala:g.id,soloEscala:!!p.soloEscala,tempo:clamp(Math.round(+p.tempo)||96,40,240)};
  $('tonicaCine').value=g.raiz;$('escalaCine').value=g.id;
  $('soloCine').setAttribute('aria-pressed',tonalidad.soloEscala);
  $('notasEscala').innerHTML=g.guia;
  $('tempoCine').value=tonalidad.tempo;
  teclado();
}
function cambiarTono(valores){
  if(ocupado||exportando)return;
  parar();historial();recuperarTono({...tonalidad,...valores});
  if(seleccion&&!visible(seleccion.m))seleccion=null;
  partitura();centrarNotas();guardar();
}
function probar(m){
  if(exportando||ocupado)return;
  const c=sonido();
  S.nota(c,voz,instrumentoActual(),m,c.currentTime,.32,.78);
}
function centrarNotas(m){
  if(!vistaEditor||!alturas.length)return;
  const objetivo=m??((oct+1)*12+(tonalidad.tonica%12)+(tonalidad.soloEscala?2:1));
  ancla=alturas.reduce((a,b)=>Math.abs(a-objetivo)<Math.abs(b-objetivo)?a:b);
  const caja=$('vistaMusical');
  caja.scrollTop=Math.max(0,(alturas.indexOf(ancla)+.5)*altoFila()-(caja.clientHeight-28)/2);
  pintarPuntero();
}
function altoFila(){return $('rejillaCine').offsetHeight/alturas.length||24;}
function pintarPuntero(){
  $('punteroNota').style.left=(celda*6.25)+'%';
  $('punteroNota').style.top=alturas.indexOf(ancla)*altoFila()+'px';
}
function moverCursor(){
  if(!vistaEditor)return;
  if(pagina!==paginaActual())pintarEditor();
  $('cursorCine').style.left='min(calc(100% - 2px), '+clamp(100*(t/anchoPagina()-pagina),0,100)+'%)';
}
function pintarPistas(){
  const caja=$('pistasCine'), inst=instrumentoActual(), pistasNotas=new Map();
  caja.replaceChildren();
  for(const n of notas){
    if(!pistasNotas.has(n.inst))pistasNotas.set(n.inst,[]);
    pistasNotas.get(n.inst).push(n);
  }
  for(const [id,lista] of pistasNotas){
    const ficha=S.INSTRUMENTOS.find(i=>i.id===id);
    if(!ficha)continue;
    const b=boton('',()=>elegirInstrumento(id));
    b.setAttribute('aria-pressed',inst===id);
    b.title=ficha.nombre+' · '+lista.length+(lista.length===1?' nota':' notas');
    b.setAttribute('aria-label',b.title);
    const titulo=document.createElement('span');titulo.textContent=ficha.nombre;
    const dibujo=document.createElement('span');
    const g=guia(),inicio=pagina*anchoPagina();
    dibujo.innerHTML=lista.filter(n=>n.t<inicio+anchoPagina()&&n.t+n.d>inicio).map(n=>
      '<i style="left:'+100*(n.t-inicio)/anchoPagina()+'%;width:'+100*n.d/anchoPagina()+'%;top:'+(12-n.m%12)+'px;background:'+g.color(n.m)+'"></i>').join('');
    b.append(titulo,dibujo);caja.appendChild(b);
  }
}
function pintarEditor(centrar=false){
  if(!vistaEditor)return;
  const g=guia(),inst=instrumentoActual(),ancho=anchoPagina();
  pagina=paginaActual();
  const inicio=pagina*ancho,fin=Math.min(total(),inicio+ancho);
  const filas=g.filas(24,108,tonalidad.soloEscala);
  const movidas=alturas.join()!==filas.join();
  alturas=filas;
  $('antesNotas').disabled=pagina===0;$('despuesNotas').disabled=fin>=total()-.000001;
  $('compases').textContent=(pagina*2+1)+'–'+(pagina*2+2);
  $('tiempoCine').innerHTML=Array.from({length:4},(_,i)=>inicio+i*ancho/4).map(s=>'<span>'+(s<total()?reloj(s):'')+'</span>').join('');
  if(movidas||$('alturas').dataset.tono!==g.raiz+'-'+g.id){
    $('alturas').dataset.tono=g.raiz+'-'+g.id;
    $('alturas').innerHTML=filas.map(m=>'<button class="'+g.tipo(m)+'" data-m="'+m+'" tabindex="-1">'+g.nombre(m,true)+'</button>').join('');
    $('fondoNotas').innerHTML=filas.map(m=>'<div class="'+g.tipo(m)+'"></div>').join('');
  }
  $('rejillaCine').style.setProperty('--limite',(100*(fin-inicio)/ancho)+'%');
  const eventos=$('eventosCine');
  eventos.replaceChildren();
  let ocultas=0;
  for(const n of notas){
    if(!visible(n.m)){ocultas++;continue;}
    if(n.inst!==inst||n.t>=fin||n.t+n.d<=inicio)continue;
    const fila=filas.indexOf(n.m);
    if(fila<0)continue;
    const b=boton(g.nombre(n.m),e=>{if(!e.detail)elegirNota(n);});
    b.className='evento '+g.tipo(n.m);
    b.setAttribute('aria-pressed',seleccion===n);
    b.title=nombre(n.m)+' · '+reloj(n.t)+' · '+segundos(n.d);
    b.setAttribute('aria-label',b.title);
    actualizarRectangulo(b,n);
    b.onpointerdown=e=>iniciarNota(e,n,b);
    b.oncontextmenu=e=>e.preventDefault();
    eventos.appendChild(b);
  }
  $('ocultasCine').textContent=ocultas?(ocultas===1?'1 nota oculta · sigue sonando':ocultas+' notas ocultas · siguen sonando'):'';
  const elegida=seleccion&&seleccion.inst===inst&&visible(seleccion.m)&&seleccion.t<fin&&seleccion.t+seleccion.d>inicio;
  $('edicionNota').hidden=!elegida;
  if(elegida)$('detalleNota').textContent=nombre(seleccion.m)+' · '+segundos(seleccion.d);
  pintarPistas();
  if(centrar||movidas)centrarNotas(elegida?seleccion.m:undefined);
  moverCursor();
}
function actualizarRectangulo(b,n){
  const ancho=anchoPagina(), inicio=pagina*ancho;
  const x=Math.max(n.t,inicio),fin=Math.min(n.t+n.d,total(),inicio+ancho);
  b.style.left=100*(x-inicio)/ancho+'%';
  b.style.width=Math.max(0,100*(fin-x)/ancho)+'%';
  b.style.top=100*alturas.indexOf(n.m)/alturas.length+'%';
  b.textContent=guia().nombre(n.m);
}
function elegirInstrumento(id){
  $('instrument').value=id;
  if(id==='cello'||id==='bajo')oct=3;else if(id==='violin')oct=4;
  seleccion=null;teclado();partitura();
  const inicio=pagina*anchoPagina();
  const primera=notas.find(n=>n.inst===id&&visible(n.m)&&n.t<inicio+anchoPagina()&&n.t+n.d>inicio);
  centrarNotas(primera?.m);
}
function elegirNota(n,centrar=true){
  seleccion=n;$('instrument').value=n.inst;
  buscar(n.t);partitura();
  if(centrar)centrarNotas(n.m);
}
function editarMusica(n,fn){
  if(ocupado||exportando||grabando)return;
  parar();historial();fn();seleccion=n;
  if(n)buscar(n.t);
  partitura();mandos();guardar();
  if(n)probar(n.m);
}
function escribirNota(m,col){
  const s=pagina*anchoPagina()+col*pasoNota();
  if(s<0||s>=total()-.001||!visible(m))return;
  const n={inst:instrumentoActual(),m,t:s,d:Math.min(total()-s,(+$('durCine').value||1)*2*pasoNota())};
  const otra=notas.find(a=>a.m===m&&a.inst===n.inst&&Math.abs(a.t-s)<.00001);
  if(otra){elegirNota(otra,false);return;}
  editarMusica(n,()=>notas.push(n));
}
function alargarNota(dir){
  const n=seleccion;if(!n)return;
  editarMusica(n,()=>{n.d=clamp(n.d+dir*pasoNota(),.04,total()-n.t);});
}
function iniciarNota(e,n,b){
  if(e.button>0||grabando||exportando||ocupado||arrastreNota)return;
  e.preventDefault();e.stopPropagation();
  parar();
  const r=b.getBoundingClientRect();
  const largo=e.clientX>=r.right-Math.min(11,r.width*.38);
  const x=e.clientX,y=e.clientY, fila=alturas.indexOf(n.m),ancho=$('rejillaCine').getBoundingClientRect().width;
  const propuesta={...n};
  arrastreNota=e.pointerId;b.setPointerCapture(e.pointerId);
  b.onpointermove=ev=>{
    if(ev.pointerId!==arrastreNota)return;
    const dc=Math.round((ev.clientX-x)*16/ancho),df=Math.round((ev.clientY-y)/altoFila());
    if(!dc&&(largo||!df))Object.assign(propuesta,n);
    else if(largo)propuesta.d=clamp(n.d+dc*pasoNota(),.04,total()-n.t);
    else{
      propuesta.t=clamp(n.t+dc*pasoNota(),0,Math.max(0,total()-.04));
      propuesta.m=alturas[clamp(fila+df,0,alturas.length-1)];
      propuesta.d=Math.min(n.d,total()-propuesta.t);
    }
    actualizarRectangulo(b,propuesta);
  };
  b.onpointerup=ev=>{
    if(ev.pointerId!==arrastreNota)return;
    b.onpointermove(ev);arrastreNota=null;
    // Evita que el clic posterior al arrastre se interprete como otra nota.
    bloquearClic=true;setTimeout(()=>{bloquearClic=false;},0);
    if(n.m===propuesta.m&&n.t===propuesta.t&&n.d===propuesta.d){
      elegirNota(n,false);probar(n.m);
    }else editarMusica(n,()=>Object.assign(n,propuesta));
  };
  b.onpointercancel=b.onlostpointercapture=ev=>{
    if(ev.pointerId===arrastreNota){arrastreNota=null;pintarEditor();}
  };
}
$('verEditor').onclick=()=>modoEditor(true);
$('verTeclado').onclick=()=>modoEditor(false);
for(const [i,n] of S.escalas.notas.entries())$('tonicaCine').add(new Option(n,i));
for(const e of S.escalas.tipos)$('escalaCine').add(new Option(e.nombre,e.id));
$('tonicaCine').onchange=()=>cambiarTono({tonica:+$('tonicaCine').value});
$('escalaCine').onchange=()=>cambiarTono({escala:$('escalaCine').value});
$('soloCine').onclick=()=>cambiarTono({soloEscala:!tonalidad.soloEscala});
$('tempoCine').onchange=()=>cambiarTono({tempo:+$('tempoCine').value||tonalidad.tempo});
$('menosNota').onclick=()=>alargarNota(-1);
$('masNota').onclick=()=>alargarNota(1);
$('borrarNota').onclick=()=>{if(seleccion&&notas.includes(seleccion))editarMusica(null,()=>notas.splice(notas.indexOf(seleccion),1));};
$('antesNotas').onclick=()=>buscar((pagina-1)*anchoPagina());
$('despuesNotas').onclick=()=>buscar((pagina+1)*anchoPagina());
$('tiempoCine').onclick=e=>{
  const r=$('tiempoCine').getBoundingClientRect();
  buscar((pagina+(e.clientX-r.left)/r.width)*anchoPagina());
};
$('alturas').onclick=e=>{const b=e.target.closest('button');if(b)probar(+b.dataset.m);};
let bloquearClic=false;
$('rejillaCine').onclick=e=>{
  if(bloquearClic||e.target.closest('button'))return;
  const r=$('rejillaCine').getBoundingClientRect();
  const fila=Math.floor((e.clientY-r.top)*alturas.length/r.height);
  if(fila<0||fila>=alturas.length)return;
  ancla=alturas[fila];celda=clamp(Math.floor((e.clientX-r.left)*16/r.width),0,15);
  pintarPuntero();escribirNota(ancla,celda);
};
$('rejillaCine').onkeydown=e=>{
  if(e.target!==$('rejillaCine')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  if(e.key==='Enter'){escribirNota(ancla,celda);return;}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')celda=clamp(celda+(e.key==='ArrowRight'?1:-1),0,15);
  else{
    ancla=alturas[clamp(alturas.indexOf(ancla)+(e.key==='ArrowUp'?-1:1),0,alturas.length-1)];
    centrarNotas(ancla);probar(ancla);
  }
  pintarPuntero();
};

function partitura(){
  pintarEditor();
  const score=$('score'),panel=$('noteEditor');score.replaceChildren();panel.replaceChildren();
  const fuera=notas.filter(n=>n.t>=total());
  const visibles=notas.filter(n=>n.t<total());
  if(!visibles.length){const texto=document.createElement('span');texto.textContent='Aquí verás las notas que grabes.';score.append(texto);}
  let min=60,max=72;
  for(const n of visibles){min=Math.min(min,n.m);max=Math.max(max,n.m);}
  for(const n of visibles){
    const descripcion=nombre(n.m)+' · '+n.t.toFixed(2)+' s';
    const b=boton('',()=>elegirNota(n)); b.style.background=guia().color(n.m);
    b.setAttribute('aria-label',descripcion);b.title=descripcion;
    b.setAttribute('aria-pressed',n===seleccion);
    Object.assign(b.style,{left:100*n.t/tramo()+'%',width:100*Math.min(n.d,total()-n.t)/tramo()+'%',top:3+51*(max-n.m)/(max-min)+'px'});
    score.appendChild(b);
  }
  panel.hidden=!notas.length;
  if(!notas.length)return;
  const lis=document.createElement('select');lis.setAttribute('aria-label','Nota que quieres editar');
  lis.add(new Option('Editar notas ('+notas.length+')',''));
  for(const [i,n] of notas.entries()){
    const opt=new Option(nombre(n.m)+' · '+n.t.toFixed(2)+' s'+(n.t>=total()?' · fuera':''),i);
    lis.add(opt);if(n===seleccion)opt.selected=true;
  }
  lis.onchange=()=>{if(lis.value!=='')elegirNota(notas[+lis.value]);else{seleccion=null;partitura();}};
  panel.append(lis);
  if(seleccion&&notas.includes(seleccion)){
    const n=seleccion;
    function ajustar(key,v){cambio(()=>{n[key]=v;t=n.t;});seleccion=n;$('instrument').value=n.inst;partitura();centrarNotas(n.m);}
    const alturasValidas=guia().filas(24,108,tonalidad.soloEscala);
    const inferior=alturasValidas.find(m=>m<n.m),superior=alturasValidas.slice().reverse().find(m=>m>n.m);
    const instrumento=document.createElement('select');instrumento.setAttribute('aria-label','Sonido de esta nota');
    for(const i of S.INSTRUMENTOS.filter(i=>i.id!=='bateria'))instrumento.add(new Option(i.nombre,i.id));
    instrumento.value=n.inst;instrumento.onchange=()=>ajustar('inst',instrumento.value);
    panel.append(instrumento,numero('Segundo',n.t,0,total()-.04,v=>ajustar('t',v)),
      numero('Duración',n.d,.04,Math.max(total(),n.d),v=>ajustar('d',v)),
      boton('Bajar tono',()=>ajustar('m',inferior),inferior==null),boton('Subir tono',()=>ajustar('m',superior),superior==null),
      boton('Borrar nota',()=>cambio(()=>notas.splice(notas.indexOf(n),1))));
  }else if(fuera.length)panel.append('Fuera del vídeo · '+fuera.length);
  $('send').disabled=!notas.length||grabando;
}
function tocar(id,ms,el){
  if(interpretacion.has(id)||ocupado||exportando)return;
  const c=sonido(),inst=$('instrument').value;
  const voces=ms.map(m=>S.voz(c,voz,inst,m,c.currentTime,null,.78));
  el.classList.add('on');
  interpretacion.set(id,{voces,el,ms,inst,desde:grabando?t:null});
}
function soltar(id){
  const g=interpretacion.get(id);if(!g)return;
  interpretacion.delete(id);g.el.classList.remove('on');g.voces.forEach(v=>v.soltar());
  if(g.desde!=null){
    for(const m of g.ms){
      const nota={inst:g.inst,m,t:g.desde,d:Math.max(.06,t-g.desde)};
      notas.push(nota);programadas.add(nota);
    }
    partitura();guardar();
  }
}
function tecla(label,ms){
  const b=boton(label,null);
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);tocar(e.pointerId,ms,b);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(evt=>b.addEventListener(evt,e=>soltar(e.pointerId)));
  b.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();tocar('foco',ms,b);}};
  b.onkeyup=()=>soltar('foco');b.onblur=()=>soltar('foco');
  b.oncontextmenu=e=>e.preventDefault();return b;
}
const letras='awsedftgyhujk';
function teclado(){
  const k=$('keys'),primera=(oct+1)*12;
  const g=guia(),solo=tonalidad.soloEscala;
  k.replaceChildren();$('chords').replaceChildren();
  $('oct').textContent='Oct. '+oct;
  $('up').disabled=oct===6;$('down').disabled=oct===2;
  const pasos=solo?g.filas(primera,primera+12,true).reverse().map(m=>m-primera):[0,2,4,5,7,9,11,12,1,3,6,8,10];
  k.style.gridTemplateColumns='repeat('+(solo?pasos.length:8)+',1fr)';
  for(const j of pasos){
    const b=tecla(g.nombre(primera+j),[primera+j]);
    b.dataset.nota=j;b.title=nombre(primera+j)+' · '+letras[j].toUpperCase();
    b.setAttribute('aria-label',b.title);
    if(!solo&&[1,3,6,8,10].includes(j)){b.className='black';b.style.left=([0,2,4,5,7,9,11].filter(n=>n<j).length*12.5)+'%';}
    b.classList.add(g.tipo(primera+j));
    k.appendChild(b);
  }
  const sc=g.intervalos;
  for(const grado of (sc.length===7?[0,4,5,3]:[0,1,2,3])){
    const ms=[0,2,4].map(k=>g.raiz+sc[(grado+k)%sc.length]+12*Math.floor((grado+k)/sc.length));
    const base=ms[0], tercera=ms[1]-base, quinta=ms[2]-base;
    const suf=tercera===3&&quinta===7?' m':quinta===6?' dim':quinta===8?' aum':tercera===4&&quinta===7?'':' · '+(grado+1);
    const s=g.nombre(base)+suf;
    const b=tecla(s,ms.map(m=>primera+((m+3)%12)-3));
    b.setAttribute('aria-label','Acorde de '+s);$('chords').appendChild(b);
  }
}
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||ocupado||exportando||$('render').open||document.querySelector('.lab-recibo[open]'))return;
  if(e.target.matches('input,select,textarea'))return;
  const i=letras.indexOf(e.key.toLowerCase());
  if(i>=0){
    const base=(oct+1)*12;
    const m=tonalidad.soloEscala?guia().filas(base,base+12,true).reverse().reduce((a,b)=>Math.abs(a-base-i)<=Math.abs(b-base-i)?a:b):base+i;
    const tecla=$('keys').querySelector('[data-nota="'+(m-base)+'"]');
    if(tecla)tocar(e.code,[m],tecla);
  }
  if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();$('play').click();}
});
document.addEventListener('keyup',e=>soltar(e.code));
window.addEventListener('blur',()=>{for(const k of [...interpretacion.keys()])soltar(k);});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&play)parar();
  if(document.hidden&&guardando){clearTimeout(guardando);persistir(version);}
});
function pendientes(){
  const p=$('incoming'),lista=E.pendientes('cine');p.hidden=!lista.length;p.replaceChildren();
  $('fromApps').textContent='+ Desde otras apps'+(lista.length?' ('+lista.length+')':'');
  if(lista.length){
    const h=document.createElement('h2');h.textContent='Audio recibido';p.append(h);
  }
  for(const x of lista){
    const fila=document.createElement('div'),nombre=document.createElement('span');fila.className='row';
    nombre.textContent=x.origen+' · '+E.resumen(x);
    const agregar=boton('Añadir pista',()=>importar([],x));agregar.className='main';
    fila.append(nombre,agregar,boton('Desde el cursor',()=>importar([],x,t)),
      boton('Descartar',()=>{E.quitar(x);pendientes();}));
    p.append(fila);
  }
}
window.addEventListener('storage',pendientes);window.addEventListener('focus',pendientes);


/* Cada vídeo conserva una envolvente de amplitud del archivo completo.
   El recorte, la velocidad y el orden solo cambian la parte que se dibuja. */
function offline(canales=1,seg=0,hz=44100){
  const A=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  return new A(canales,Math.max(1,Math.round(hz*seg)),hz);
}
function picosDe(buffer){
  const n=Math.max(1,Math.min(60000,Math.ceil(buffer.duration*90)));
  const picos=new Float32Array(n);
  for(let ch=0;ch<Math.min(buffer.numberOfChannels||1,2);ch++){
    const data=buffer.getChannelData(ch),paso=data.length/n;
    for(let i=0;i<n;i++){
      let m=picos[i];
      for(let k=Math.floor(i*paso),fin=Math.floor((i+1)*paso);k<fin;k++)m=Math.max(m,Math.abs(data[k]));
      picos[i]=m;
    }
  }
  return picos;
}
let colaOnda=Promise.resolve();
function analizarVideo(m){
  m.leyendo=true;
  colaOnda=colaOnda.then(async()=>{
    if(!medios.has(m.file))return;
    try{
      // En vídeos grandes, muestrear al reproducir evita duplicar el archivo en memoria.
      if(m.file.size>160*1024*1024||m.video.duration>1200)throw Error();
      const b=await offline(1,0,12000).decodeAudioData(await m.file.arrayBuffer());
      m.picos=picosDe(b);m.sinSonido=!m.picos.some(n=>n>.0001);
    }catch{
      m.sinSonido=m.video.audioTracks?.length===0;
      m.vivo=!m.sinSonido;m.picos=new Float32Array(Math.min(60000,Math.ceil(m.video.duration*40)));
    }
    m.leyendo=false;
    if(clips.some(c=>c.medio===m))ondasCamara();
  }).catch(()=>{m.leyendo=false;});
}
const muestras=new Float32Array(2048);
function muestraEnVivo(m){
  if(!m.vivo||!analizador)return;
  analizador.getFloatTimeDomainData(muestras);
  const i=Math.floor((m.picos.length-1)*m.video.currentTime/m.video.duration);
  let alto=0;
  for(const s of muestras)alto=Math.max(alto,Math.abs(s));
  if(alto>.0001)m.hayMuestra=true;
  m.picos[i]=Math.max(m.picos[i]||0,alto);
  if(!exportando&&(!m.ultimo||performance.now()-m.ultimo>225)){
    m.ultimo=performance.now();
    clips.forEach((c,i)=>{
      if(c.medio!==m)return;
      const b=$('originalWaves').children[i];
      if(b)dibujarOnda(b,m.picos,largo(c)/tramo(),m.video.duration,c.ini,c.fin);
    });
    actualizarSilencios();
  }
}
function dibujarOnda(b,datos,ancho,duracion,desde=0,hasta=duracion,repetir=false){
  if(!datos?.length||!(duracion>0))return;
  const graf=b.children[0]||document.createElement('canvas');
  const w=graf.width=clamp(Math.round(visorTiempo.clientWidth*ampliacion*ancho*1.5),12,4096);
  graf.height=80;graf.setAttribute('aria-hidden','true');
  const g=graf.getContext('2d'),n=datos.length;
  const paso=(hasta-desde)*n/duracion/w;
  g.fillStyle=b.dataset.pista?'#c9b9ff':'#83f5d9';g.globalAlpha=.25;g.fillRect(0,39,w,2);g.globalAlpha=.92;
  // Cada columna representa el pico real de su intervalo, sin inventar muestras.
  for(let k=0;k<w;k+=3){
    const a=desde*n/duracion+k*paso;
    let v=0;
    for(let i=Math.floor(a),z=Math.min(Math.ceil(a+paso*3),Math.floor(a)+n);i<z;i++){
      if(!repetir&&i>=n)break;
      v=Math.max(v,datos[i%n]||0);
    }
    const h=Math.min(39,Math.sqrt(v)*39);
    if(h>0)g.fillRect(k,40-h,2,h*2);
  }
  if(!b.children.length)b.append(graf);
}
function estadoSilencio(){
  if(esDemo())return;
  const c=clips[indice];if(!c)return;
  const todo=$('muteAll'),uno=$('muteShot');
  todo.textContent=silencioVideo?'Activar audio del vídeo':'Silenciar vídeo';
  todo.setAttribute('aria-pressed',silencioVideo);
  uno.textContent=(c.mudo?'Activar':'Silenciar')+' plano '+(indice+1);
  uno.setAttribute('aria-pressed',!!c.mudo);uno.hidden=clips.length<2&&!c.mudo;
  $('original').disabled=silencioVideo;
}
function actualizarSilencios(){
  estadoSilencio();
  [...$('originalWaves').children].forEach((b,i)=>{
    const c=clips[i],m=c.medio;
    const apagado=silencioVideo||c.mudo||+$('original').value===0;
    const texto=apagado?'Silenciado':m.leyendo?'Leyendo audio…':m.sinSonido?'Sin señal':m.vivo&&!m.hayMuestra?'Onda al reproducir':'Audio';
    b.classList.toggle('silent',!!apagado);b.setAttribute('aria-pressed',!!c.mudo);
    b.title='Plano '+(i+1)+' · '+texto+' · '+(c.mudo?'Activar':'Silenciar')+' este plano';
    b.setAttribute('aria-label',b.title);b.children[b.children.length-1].textContent=(i+1)+' · '+texto;
  });
  [...$('audioLayers').children].forEach((fila,i)=>{
    const p=pistas[i];fila.children[0]?.classList.toggle('silent',!!(p.mudo||!p.vol||!+$('baseVol').value));
  });
}
function silenciar(i){
  if(esDemo()||ocupado||exportando)return;
  if(!grabando)historial();
  if(i==null)silencioVideo=!silencioVideo;
  else{
    clips[i].mudo=!clips[i].mudo;
    if(silencioVideo)mensaje('El audio general del vídeo está apagado. Pulsa «Activar audio del vídeo» para oír los planos activos.');
  }
  nivel();actualizarSilencios();guardar();
}
$('muteAll').onclick=()=>silenciar();
$('muteShot').onclick=()=>silenciar(indice);
function ondasCamara(){
  const fila=$('originalWaves');
  fila.replaceChildren();fila.hidden=$('cameraMix').hidden=esDemo();
  if(esDemo())return;
  $('waveHelp').textContent=clips.some(c=>c.medio.vivo)?
    'Algunas ondas se dibujan al reproducir. Toca una onda para silenciar su plano.':
    'Toca la onda de un plano para silenciarlo.';
  for(const [i,c] of clips.entries()){
    const b=boton('',()=>silenciar(i)),m=c.medio;
    const ancho=largo(c)/tramo();b.style.width=100*ancho+'%';b.className='wave';
    dibujarOnda(b,m.picos,ancho,m.video.duration,c.ini,c.fin);
    b.append(document.createElement('span'));fila.append(b);
  }
  actualizarSilencios();
}
function moverPista(b,p){
  let arrastre=null;
  b.onpointerdown=e=>{
    if(e.button>0||e.isPrimary===false||grabando||exportando||ocupado||gesto)return;
    e.preventDefault();parar();
    arrastre={x:e.clientX,id:e.pointerId,desde:p.desde,ancho:$('timeline').getBoundingClientRect().width};
    b.setPointerCapture(e.pointerId);
  };
  b.onpointermove=e=>{
    const a=arrastre;if(!a||e.pointerId!==a.id)return;
    if(Math.abs(e.clientX-a.x)<3&&!a.movido)return;
    a.movido=true;
    a.desde=clamp(p.desde+(e.clientX-a.x)*tramo()/a.ancho,0,Math.max(0,total()-.05));
    b.style.left=100*a.desde/tramo()+'%';
    b.children[b.children.length-1].textContent=reloj(a.desde)+' · '+p.nombre;
  };
  b.onpointerup=e=>{
    const a=arrastre;if(!a||a.id!==e.pointerId)return;
    b.onpointermove(e);arrastre=null;
    if(a.movido)cambio(()=>{t=p.desde=a.desde;});
    else{const r=$('timeline').getBoundingClientRect();buscar((e.clientX-r.left)*tramo()/r.width);}
  };
  b.onpointercancel=b.onlostpointercapture=()=>{if(arrastre){arrastre=null;pintarOndas();}};
}
function pintarOndas(){
  const capas=$('audioLayers');capas.replaceChildren();capas.hidden=!pistas.length;
  for(const [i,p] of pistas.entries()){
    const fila=document.createElement('div');fila.className='wave-lane';capas.append(fila);
    if(!p.buffer||p.desde>=total()){fila.hidden=true;continue;}
    const b=boton('',e=>{if(!e?.detail){buscar(p.desde);seguir(t);}});
    b.className='wave';b.dataset.pista='1';b.title=p.nombre+' · Arrastra para cambiar el inicio';
    b.setAttribute('aria-label',b.title);
    const dur=Math.min(total()-p.desde,p.bucle?Infinity:p.buffer.duration);
    const ancho=dur/tramo();
    b.style.left=100*p.desde/tramo()+'%';b.style.width=100*ancho+'%';
    dibujarOnda(b,p.picos,ancho,p.buffer.duration,0,dur,p.bucle);
    const label=document.createElement('span');label.textContent=(i+1)+' · '+p.nombre;
    b.append(label);fila.append(b);moverPista(b,p);
  }
  ondasCamara();actualizarSilencios();
}
function pintarAudio(){
  const mix=$('trackMix');mix.replaceChildren();mix.hidden=!pistas.length;
  for(const [i,p] of pistas.entries()){
    const fila=document.createElement('div');fila.className='row track-strip';
    const titulo=document.createElement('strong'),meta=document.createElement('small');
    titulo.textContent=(i+1)+' · '+p.nombre;
    meta.textContent=p.fallo?'No se pudo leer el archivo':p.origen+' · '+reloj(p.buffer.duration)+(p.desde>=total()?' · Fuera del montaje':'');
    titulo.append(meta);fila.append(titulo);
    if(!p.fallo){
      const mute=boton('',()=>{
        if(!grabando)historial();p.mudo=!p.mudo;refrescar();nivel();actualizarSilencios();guardar();
      });
      function refrescar(){mute.textContent=p.mudo?'Activar':'Silenciar';mute.setAttribute('aria-pressed',p.mudo);}
      refrescar();
      const vol=document.createElement('label'),control=document.createElement('input');
      vol.textContent='Volumen';Object.assign(control,{type:'range',min:0,max:1,step:.01,value:p.vol});
      control.oninput=()=>{p.vol=+control.value;nivel();actualizarSilencios();guardar();};vol.append(control);
      const repetir=document.createElement('label'),check=document.createElement('input');
      Object.assign(check,{type:'checkbox',checked:p.bucle});repetir.append(check,'Bucle');
      check.onchange=()=>cambio(()=>p.bucle=check.checked);
      const mover=s=>cambio(()=>{p.desde=clamp(s,0,Math.max(0,total()-.05));t=p.desde;});
      const aqui=boton('Aquí',()=>mover(t));aqui.title='Empezar en el cursor';
      fila.append(mute,vol,numero('Inicio (s)',p.desde,0,total(),mover),aqui,repetir);
    }
    const quitar=boton('Quitar',()=>cambio(()=>pistas.splice(i,1)));
    quitar.setAttribute('aria-label','Quitar '+p.nombre);fila.append(quitar);mix.append(fila);
  }
  pintarOndas();
}

/* Las apps de composición envían eventos. Aquí se convierten en audio
   con los mismos instrumentos que usa Estudio, dentro del navegador. */
async function realizarIdea(x){
  const lista=[];
  let dur=0;
  if(x.tipo==='patron'){
    const paso=60/x.bpm/x.div,raiz=x.tono==='m'?33:36;
    const bajo={'1':0,m:3,'3':4,'5':7,'6':9,'7':10,'8':12};
    dur=x.pasos*paso;
    for(const [ins,ritmo] of x.filas){
      for(const [i,ch] of Array.from(ritmo.slice(0,x.pasos)).entries()){
        if(ch==='.')continue;
        const t=i*paso;
        if(ins==='bajo')lista.push({inst:'bajo',m:raiz+(bajo[ch]||0),t,d:paso*1.8,v:.8});
        else if(ins==='acorde')for(const iv of [0,x.tono==='m'?3:4,7])lista.push({inst:'cuerda',m:raiz+24+iv,t,d:.12,v:.5});
        else{
          const z=S.PIEZAS.find(p=>p.id===ins);
          if(z)lista.push({inst:'bateria',m:z.midi,t,d:paso,v:ch==='X'?1:ch==='o'?.3:.7});
        }
      }
    }
  }else if(x.tipo==='acordes'){
    const paso=clamp(Number(x.paso)||1,.12,12);
    dur=x.acordes.length*paso;
    x.acordes.forEach((a,i)=>a.notas.forEach(m=>lista.push({inst:'teclas',m,t:i*paso,d:paso*.92,v:.6})));
  }else if(x.tipo==='notas'){
    dur=Number(x.duracion)||0;
    for(const n of x.notas){lista.push(n);dur=Math.max(dur,n.t+n.d);}
  }
  if(!lista.length||!(dur>0&&dur<3600))throw Error('idea');
  const o=offline(1,dur),bus=o.createDynamicsCompressor();
  bus.threshold.value=-9;bus.ratio.value=5;bus.connect(o.destination);
  for(const n of lista)S.nota(o,bus,S.INSTRUMENTOS.some(i=>i.id===n.inst)?n.inst:'piano',n.m,n.t,n.d,n.v||.74);
  const buffer=await o.startRendering();
  return {buffer,file:S.wavDeBuffer(buffer)};
}
async function crearPista(file,a={},buffer=null){
  if(!buffer)buffer=await offline().decodeAudioData(await file.arrayBuffer());
  return {
    file,buffer,picos:picosDe(buffer),nombre:a.nombre||file.name||'Audio',
    origen:a.origen||'Archivo',desde:Math.max(0,+a.desde||0),vol:clamp(a.vol??1,0,1),
    mudo:!!a.mudo,bucle:!!a.bucle
  };
}
async function importar(files,x=null,desde=0){
  if(ocupado||exportando)return;
  parar();bloquear(true);
  const nuevas=[],fallos=[];
  const estado=$('saveState'),anterior=estado.textContent;
  estado.textContent='Preparando el audio…';
  try{
    if(x){
      const datos=x.fichero?{file:await E.datos(x.fichero)}:await realizarIdea(x);
      const nombre=x.titulo||x.estilo||x.acordes?.map(a=>a.nombre).join(' · ')||'Melodía';
      nuevas.push(await crearPista(datos.file,{nombre,origen:x.origen,desde:clamp(desde,0,total()-.05),
          bucle:x.tipo==='patron'||x.tipo==='acordes'},datos.buffer));
    }else{
      for(const file of files){
        try{nuevas.push(await crearPista(file));}catch{fallos.push(file.name);}
      }
    }
    if(!nuevas.length)throw Error('audio');
    bloquear(false);cambio(()=>{pistas.push(...nuevas);t=nuevas[0].desde;});
    $('appAudio').hidden=true;$('fromApps').setAttribute('aria-expanded','false');
    if(x){
      // Conservar el envío si el navegador no consigue escribir el borrador.
      clearTimeout(guardando);bloquear(true);
      if(await persistir(version)){E.quitar(x);pendientes();}
      else{mensaje('Puedes escuchar la pista. El envío se conserva porque no se guardó el borrador.');return;}
    }
    mensaje(fallos.length?'No se pudo abrir '+fallos.join(', '):nuevas.length===1?'Pista añadida · '+nuevas[0].nombre:nuevas.length+' pistas añadidas');
    $('editPanel').scrollIntoView({block:'nearest'});
  }catch(err){
    estado.textContent=anterior;
    mensaje(err.message==='idea'?'Revisa la duración y las notas en la app de origen.':'No se pudo abrir el audio. Prueba a enviarlo de nuevo o usa WAV o MP3.');
  }finally{bloquear(false);}
}

let capturada,finalCorrecto=false;
function renderizar(){
  if(exportando||ocupado)return;
  parar();
  for(const id of [...interpretacion.keys()])soltar(id);
  buscar(0);sonido();
  const dlg=$('render');
  if(urlFinal){URL.revokeObjectURL(urlFinal);urlFinal=null;}
  $('progress').value=0;$('cancel').textContent='Cancelar';$('download').hidden=true;
  $('renderStatus').textContent='Se graba en tiempo real. Mantén esta pestaña abierta hasta el final de la escena.';
  dlg.showModal();
  try{
    if(!window.MediaRecorder||!pantalla.captureStream||!ac.createMediaStreamDestination)throw Error();
    const mime=['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(m=>MediaRecorder.isTypeSupported(m));
    if(!mime)throw Error();
    const trozos=[];
    destino=ac.createMediaStreamDestination();bus.connect(destino);
    capturada=pantalla.captureStream(30);
    capturada.addTrack(destino.stream.getAudioTracks()[0]);
    recorder=new MediaRecorder(capturada,{mimeType:mime,videoBitsPerSecond:4400000,audioBitsPerSecond:160000});
    const tipo=recorder.mimeType||mime;
    recorder.ondataavailable=e=>{if(e.data.size)trozos.push(e.data);};
    recorder.onerror=()=>{parar();$('renderStatus').textContent='No se ha podido codificar el montaje. Prueba otro navegador.';};
    recorder.onstop=()=>{
      liberar();
      if(finalCorrecto&&trozos.length){
        urlFinal=URL.createObjectURL(new Blob(trozos,{type:tipo}));
        const ext=tipo.includes('mp4')?'mp4':'webm';
        const a=$('download');a.href=urlFinal;a.download='AltilloLAB-Cine.'+ext;
        a.textContent='Guardar vídeo · '+ext.toUpperCase();a.hidden=false;
        $('renderStatus').textContent='El vídeo con tu banda sonora está listo. Guárdalo antes de salir.';
        $('progress').value=1;
      }else $('renderStatus').textContent='La exportación se ha interrumpido. Tu montaje sigue aquí.';
      $('cancel').textContent='Cerrar';
    };
    recorder.start(500);exportando=true;finalCorrecto=false;empezar();
  }catch{
    liberar();
    $('renderStatus').textContent='Este navegador no permite grabar la mezcla de vídeo y audio. Prueba en Chrome o Safari actualizados.';
    $('cancel').textContent='Cerrar';
  }
}
function liberar(){
  if(destino)bus.disconnect(destino);
  capturada?.getTracks().forEach(track=>track.stop());
  capturada=destino=recorder=null;exportando=false;
}
function finalizar(ok){
  finalCorrecto=ok;
  if(recorder&&recorder.state!=='inactive')recorder.stop();
}
$('cancel').onclick=()=>{if(exportando)parar();$('render').close();};
$('render').oncancel=()=>{if(exportando)parar();};
$('export').onclick=renderizar;
$('play').onclick=()=>play?parar():empezar();
$('record').onclick=()=>{if(grabando){parar();modoEditor(true);}else{parar();modoEditor(false);empezar(true);}};
$('rewind').onclick=()=>buscar(0);
$('seek').oninput=e=>{buscar(+e.target.value);seguir(t);};
$('score').onclick=e=>{
  if(e.target.closest('button'))return;
  const r=$('score').getBoundingClientRect();
  seleccion=null;buscar((e.clientX-r.left)*tramo()/r.width);partitura();
};
$('undo').onclick=()=>{
  if(!pila.length)return;
  parar();({clips,notas,pistas,silencioVideo,indice,t,formato,referencia,tonalidad}=pila.pop());recuperarTono(tonalidad);seleccion=null;actualizar();guardar();limpiarMedios();
};
$('reset').onclick=()=>{
  parar();
  if(!confirm('¿Empezar un montaje nuevo? Se sustituirá el borrador de este navegador. Puedes deshacerlo mientras sigas aquí.'))return;
  cambio(()=>{clips=[];notas=[];t=0;indice=0;pistas=[];silencioVideo=false;recuperarTono();});
};
$('capture').onclick=()=>$('camera').click();
$('add').onclick=()=>$('files').click();
for(const id of ['camera','files'])$(id).onchange=e=>{const files=Array.from(e.target.files);e.target.value='';agregar(files);};
$('down').onclick=()=>{oct--;teclado();centrarNotas();};$('up').onclick=()=>{oct++;teclado();centrarNotas();};
for(const i of S.INSTRUMENTOS.filter(i=>i.id!=='bateria'))$('instrument').add(new Option(i.nombre,i.id));
$('instrument').value='cuerdas';
$('instrument').onchange=()=>elegirInstrumento(instrumentoActual());
for(const k of ['notesVol','baseVol','original'])$(k).oninput=()=>{nivel();actualizarSilencios();guardar();};
$('loadBase').onclick=()=>$('music').click();
$('music').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)importar(files);};
$('fromApps').onclick=()=>{
  const panel=$('appAudio');panel.hidden=!panel.hidden;
  $('fromApps').setAttribute('aria-expanded',!panel.hidden);
  if(!panel.hidden){parar();pendientes();}
};
$('send').onclick=()=>{
  parar();
  if(notas.length)E.enviar({tipo:'notas',origen:'Cine',notas,...tonalidad});
};
async function restaurar(){
  bloquear(true);recuperarTono();pendientes();actualizar();
  try{
    const p=await E.datos('proyecto');
    if(!p){$('saveState').textContent='Tu montaje se guardará en este navegador.';return;}
    $('saveState').textContent='Abriendo el último montaje…';
    const lista=[];
    for(const c of p.clips)lista.push({medio:await leerClip(c.file),ini:c.ini,fin:c.fin,
      vel:clamp(c.vel||1,.25,4),zoom:clamp(c.zoom||1,.25,6),x:c.x||0,y:c.y||0,mudo:!!c.mudo});
    clips=lista;notas=p.notas;
    recuperarTono(p.tonalidad);
    if(notas.length&&S.INSTRUMENTOS.some(i=>i.id===notas[0].inst))$('instrument').value=notas[0].inst;
    formato=Object.hasOwn(formatos,p.formato)?p.formato:orientacion(clips[0]);
    ['original','notesVol','baseVol'].forEach((k,i)=>$(k).value=p.niveles[i]);
    silencioVideo=!!p.silencioVideo;
    for(const a of p.pistas||(p.base?[{file:p.base,nombre:p.base.name||'Base anterior'}]:[])){
      try{pistas.push(await crearPista(a.file,a));}
      catch{pistas.push({...a,fallo:true});mensaje('No se pudo leer una pista. El archivo se conserva en tu borrador.');}
    }
    $('saveState').textContent='Borrador recuperado en este navegador';
  }catch{
    $('saveState').textContent='No se pudo recuperar el borrador. Comprueba los permisos del navegador.';
  }finally{bloquear(false);actualizar();centrarNotas(notas.find(n=>n.inst===instrumentoActual()&&visible(n.m))?.m);}
}
restaurar();
})();
