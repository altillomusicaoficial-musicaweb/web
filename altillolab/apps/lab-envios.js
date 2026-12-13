/* El paquete queda en este navegador. Cada idea tiene su propia clave.
   Los vídeos y los audios se guardan como Blob, sin convertirlos a texto. */
(function(){
'use strict';
const prefix='altillolab-envio-', anterior='altillolab-portapapeles';
const id=()=>crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
let db;
function archivos(){
  if(!db) db=new Promise((resolve,reject)=>{
    const req=indexedDB.open('altillolab-montaje',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('datos');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  return db;
}
async function datos(key,value){
  const bd=await archivos();
  return new Promise((resolve,reject)=>{
    const tx=bd.transaction('datos',value===undefined?'readonly':'readwrite'), store=tx.objectStore('datos');
    const req=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=tx.onerror=()=>reject(tx.error);
  });
}
function valido(x){
  if(!x || typeof x!=='object')return false;
  const midi=n=>Number.isInteger(n)&&n>=0&&n<=127;
  switch(x.tipo){
    case 'patron':return x.div>=1&&x.div<=16&&x.pasos>=1&&x.pasos<=512&&x.bpm>0&&Array.isArray(x.filas)&&x.filas.every(f=>Array.isArray(f)&&typeof f[1]==='string');
    case 'acordes':return Array.isArray(x.acordes)&&x.acordes.length&&x.acordes.every(a=>Array.isArray(a.notas)&&a.notas.length&&a.notas.every(midi));
    case 'voz':case 'mezcla':return typeof x.fichero==='string'&&x.fichero.startsWith('audio-');
    case 'notas':return Array.isArray(x.notas)&&x.notas.length&&x.notas.every(n=>midi(n.m)&&Number.isFinite(n.t)&&n.t>=0&&n.t<86400&&Number.isFinite(n.d)&&n.d>0&&n.d<86400);
  }
  return false;
}
function pendientes(destino='estudio'){
  const lista=[];
  try{
    for(const k of Object.keys(localStorage)){
      if(!k.startsWith(prefix)&&k!==anterior)continue;
      try{
        const x=JSON.parse(localStorage.getItem(k));
        if(valido(x)&&(x.destino||'estudio')===destino)lista.push({...x,clave:k});
      }catch{}
    }
  }catch{}
  return lista.sort((a,b)=>a.cuando-b.cuando);
}
function quitar(x){
  localStorage.removeItem(x.clave);
  if(x.fichero)datos(x.fichero,null).catch(()=>{});
}
function resumen(x){
  switch(x.tipo){
    case 'patron':return x.estilo+' · '+x.compas+' · '+x.bpm+' ppm';
    case 'acordes':return x.acordes.length+' acordes · '+x.acordes.slice(0,6).map(a=>a.nombre).join(' · ')+(x.acordes.length>6?' …':'');
    case 'voz':return (x.origen==='Revisión'?'Versión · ':'Nota de voz · ')+x.titulo;
    case 'notas':return x.notas.length+' notas · '+(x.origen==='Cine'?'banda sonora':'transcripción');
    case 'mezcla':return 'Mezcla · '+x.titulo;
    case 'letra':return 'Letra · '+x.titulo;
  }
}
function continuar(x){
  const nombre={estudio:'Estudio',teleprompter:'Teleprompter',cine:'Cine'}[x.destino];
  const dentro=parent!==window && (/\/estudio\//.test(document.referrer)||window.name==='altillolab-estudio');
  if(dentro&&x.destino!=='cine'){
    parent.postMessage({altillolab:'recibir',destino:x.destino,clave:x.clave},location.origin);
    return;
  }
  const d=document.createElement('dialog');
  d.className='lab-recibo';
  d.innerHTML='<form method="dialog"><h2></h2><p></p><p></p><div class="botones"><a class="btn"></a><button class="btn contorno">Seguir aquí</button></div></form>';
  d.querySelector('h2').textContent='Listo para '+nombre;
  d.querySelector('p').textContent=resumen(x);
  d.querySelectorAll('p')[1].textContent=x.destino==='estudio'?'Elige la canción y la parte al llegar. Tus pistas se conservan.':x.destino==='cine'?'En Cine, pulsa «Añadir pista» para escucharla con tu vídeo. Las demás pistas se conservan.':'Crea una canción con la letra y marca cuándo entra cada verso.';
  const a=d.querySelector('a');
  a.href='../'+x.destino+'/index.html#'+(x.clave||'entrante');
  a.textContent='Abrir '+nombre;
  if(dentro&&x.destino==='cine')a.target='_top';
  d.addEventListener('close',()=>d.remove());
  document.body.append(d);d.showModal();a.focus();
}
async function enviar(paquete,blob){
  const x={...paquete,destino:paquete.destino||'estudio',cuando:Date.now(),clave:prefix+id()};
  try{
    if(location.protocol==='file:')throw Error('local');
    if(blob){x.fichero='audio-'+id();await datos(x.fichero,blob);}
    if(x.tipo==='letra')localStorage.setItem('altillolab-letra-entrante',JSON.stringify(x));
    else{
      if(!valido(x))throw Error('formato');
      localStorage.setItem(x.clave,JSON.stringify(x));
    }
  }catch(e){
    if(x.fichero)datos(x.fichero,null).catch(()=>{});
    alert(e.message==='local'?'Para pasar ideas entre apps, abre la versión web de AltilloLAB.':e.message==='formato'?'No se reconoce la idea. Revisa las notas antes de enviarla.':'No se pudo guardar el envío. Comprueba el espacio disponible y los permisos de este navegador.');
    return false;
  }
  continuar(x);
  return true;
}
window.LabEnvios={pendientes,quitar,resumen,enviar,datos,prefix,anterior};
})();
