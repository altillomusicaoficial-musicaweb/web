/* AltilloLAB · precios con fecha, contacto, origen de la visita y prueba de sonido. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  /* Avisos internos para medir más adelante. Nunca llevan datos personales. */
  const event = (name, mode = '') => window.dispatchEvent(new CustomEvent('altillolab', {detail:{name, mode}}));
  document.addEventListener('click', e => { const a = e.target.closest('[data-event]'); if (a) event(a.dataset.event, a.dataset.mode); });

  /* De dónde viene la visita (utm_source del enlace). Se recuerda solo mientras dura la visita. */
  let origen = '';
  try {
    const q = new URLSearchParams(location.search);
    origen = [q.get('utm_source'), q.get('utm_content')].filter(Boolean).join(' / ').replace(/[^\w\-\/ ]/g, '').slice(0, 60);
    if (origen) sessionStorage.setItem('altillolab-origen', origen); else origen = sessionStorage.getItem('altillolab-origen') || '';
  } catch (e) {}
  window.ALTILLO_ORIGEN = origen;

  /* data-hasta="2026-12-31": se ve hasta ese día incluido. data-desde: a partir de ese día. Hora de Madrid. */
  const hoy = new Date().toLocaleDateString('sv-SE', {timeZone:'Europe/Madrid'});
  $$('[data-hasta]').forEach(x => { x.hidden = hoy > x.dataset.hasta; });
  $$('[data-desde]').forEach(x => { x.hidden = hoy < x.dataset.desde; });
  $$('[data-quedan]').forEach(x => {
    const d = Math.round((Date.parse(x.dataset.quedan) - Date.parse(hoy)) / 864e5);
    x.textContent = d < 0 ? '' : d === 0 ? 'Último día.' : d === 1 ? 'Queda 1 día.' : 'Quedan ' + d + ' días.';
  });

  /* Escríbenos aquí mismo: prepara el WhatsApp a Ariana */
  const f = $('#f-escribe');
  if (f) {
    $$('[data-modo]').forEach(a => { if (a.tagName === 'A') a.addEventListener('click', () => {
      const o = f.pago.querySelector('option[data-modo="' + a.dataset.modo + '"]'); if (o) o.selected = true;
      setTimeout(() => f.nombre.focus({preventScroll:true}), 500);
    }); });
    f.addEventListener('submit', e => {
      e.preventDefault();
      let t = 'Hola, soy ' + f.nombre.value.trim() + '. Me interesa el AltilloLAB (enero-marzo 2027).\nOpción: ' + f.pago.value + '.';
      if (f.msg.value.trim()) t += '\n' + f.msg.value.trim();
      if (origen) t += '\n(Os encontré por: ' + origen + ')';
      event('preparar_consulta');
      window.open('https://wa.me/34629788980?text=' + encodeURIComponent(t), '_blank', 'noopener');
    });
  }
  /* En el móvil la canasta espera a que pases la portada, para no tapar el botón de precios */
  const cesta = $('#canasta'), portada = $('#video');
  if (cesta && portada) {
    const mira = () => cesta.classList.toggle('espera', portada.getBoundingClientRect().bottom > innerHeight * .6);
    mira(); addEventListener('scroll', mira, {passive:true});
  }
  /* Botones que abren la canasta del teléfono */
  $$('[data-llamada]').forEach(b => b.addEventListener('click', () => {
    const c = $('#canasta'); if (c && c.classList.contains('plegada')) $('#can-cesta').click();
    event('abrir_llamada');
  }));

  if (!$('.escucha')) return;
  // Ejercicio instrumental original. La misma frase en tres arreglos. Sin micrófono ni red.
  let ac, bus, raf, current, cancion;
  const progress=$('.pulso i'), status=$('#estado-audio');
  function stop(){
    cancelAnimationFrame(raf);
    if(bus) bus.disconnect();bus=null;
    if(cancion){cancion.pause();cancion=null}
    if(current)current.setAttribute('aria-pressed','false');
    current=null;progress.style.width='0';status.textContent='Pulsa una pista para escucharla.';
  }
  document.querySelectorAll('.escucha').forEach(button=>button.onclick=async()=>{
    const same=current===button;stop();if(same)return;
    if(button.dataset.src){
      current=button;const a=cancion=new Audio(button.dataset.src);
      a.addEventListener('timeupdate',()=>{if(cancion===a&&a.duration)progress.style.width=100*a.currentTime/a.duration+'%'});
      a.addEventListener('ended',()=>{if(cancion===a)stop()});
      try{await a.play();if(cancion!==a){a.pause();return}
        button.setAttribute('aria-pressed','true');status.textContent='Sonando · «Empecinadas», Altillo';event('escuchar_pista','disco');
      }catch{if(cancion===a){stop();status.textContent='Audio no disponible en este navegador.'}}
      return;
    }
    try{
      ac ||= new (window.AudioContext||window.webkitAudioContext)();
      current=button;await ac.resume();if(current!==button)return;
      const level=Number(button.dataset.track);
      bus=ac.createGain(); bus.gain.value=.55;bus.connect(ac.destination);
      const start=ac.currentTime+.05, beat=.45, length=16*beat+.46;
      function note(n,t,d,vol,kind='sine',drop=false){
        const o=ac.createOscillator(),g=ac.createGain(),at=start+t*beat;
        o.type=kind;o.frequency.setValueAtTime(440*2**((n-69)/12),at);
        if(drop)o.frequency.exponentialRampToValueAtTime(48,at+.1);
        g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(vol,at+.018);
        g.gain.exponentialRampToValueAtTime(.0001,at+d*beat);
        o.connect(g);g.connect(bus);o.start(at);o.stop(at+d*beat+.01);
      }
      [[69,0,1.4],[72,1.5,1],[76,2,2.1],[74,4,1.6],[72,5.5,1],[69,6,2],[67,8,1.4],[69,9,1.3],[72,10,1.9],[71,12,1.2],[67,13,1.1],[69,14,2.7]].forEach(([n,t,d])=>{
        note(n,t,d,.35,'triangle');note(n+12,t,d/2,.055);
      });
      if(level>1) [[45,52,60],[41,48,57],[48,55,64],[43,50,59]].forEach((ch,i)=>{
        ch.forEach((n,j)=>note(n+12,4*i+j*.09,4.2,.09));
        for(let j=0;j<4;j++)note(ch[j%3]+12,4*i+.5+j,1.5,.1,'triangle');
        if(level===3){note(ch[0]-12,i*4,4,.34);note(ch[0],i*4+2.5,1.6,.18)}
      });
      if(level===3)for(let i=0;i<16;i++){
        if(i%2===0)note(50,i,.75,.48,'sine',true);
        else [78,84,89].forEach(n=>note(n,i,.27,.055,'triangle',true));
        note(105,i+.5,.13,.025,'triangle');
      }
      button.setAttribute('aria-pressed','true');status.textContent='Sonando · '+button.querySelector('b').textContent;
      event('escuchar_pista',String(level));
      function frame(){const f=(ac.currentTime-start)/length;if(f>=1){stop();return}progress.style.width=Math.max(0,100*f)+'%';raf=requestAnimationFrame(frame)}
      frame();
    }catch{stop();status.textContent='Audio no disponible en este navegador.'}
  });
  $('#v-pres')?.addEventListener('play',stop);
  window.addEventListener('pagehide',stop);
})();
