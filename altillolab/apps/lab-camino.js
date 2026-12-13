/* «Y ahora, ¿qué?»: al final de cada app, a dónde seguir con lo que acabas de hacer.
   Se carga con <script src="../lab-camino.js" defer></script>. Dentro del Estudio (cajonera) no sale. */
(function(){
  if(window.self !== window.top) return;
  const APPS = {
    cine:['Cine','Música para tus vídeos'], estudio:['Estudio','Tu cuaderno de maquetas'], coetus:['Coetus','Sacar canciones de oído'], revision:['Revisión','Escuchar y apuntar'],
    armonia:['Armonía','Escalas y acordes'], termograma:['Termograma','La tensión de los acordes'], atlas:['Atlas','Estilos y ritmos'],
    biblioteca:['Biblioteca','Letras con textos encontrados'], teleprompter:['Teleprompter','La letra a tiempo'], bitacora:['Bitácora','Que no se escape nada']
  };
  const SIGUE = {
    cine:[['estudio','Envía tus notas desde el teclado para editarlas pista a pista.'],['atlas','Elige un ritmo para el movimiento de la escena.'],['termograma','Busca los acordes del momento de mayor tensión.']],
    estudio:[['cine','Monta tus vídeos. Si ya tienes la música, usa «Enviar mezcla a Cine» arriba.'],['revision','Para pasar la canción, pulsa «Enviar mezcla a Revisión» arriba.'],['teleprompter','Pon la letra delante y cántala encima.'],['bitacora','Apunta qué le falta antes de cerrar.']],
    coetus:[['armonia','¿Qué escala hay detrás de esos acordes? Míralo.'],['atlas','Busca el estilo y llévate su patrón.'],['estudio','Ahora haz la tuya con lo que has aprendido.']],
    revision:[['estudio','Graba la versión siguiente con lo que has apuntado.'],['teleprompter','¿El problema está en la letra? Mírale la métrica.'],['bitacora','Guarda la idea que ha salido al escuchar.']],
    armonia:[['termograma','Dale color a esa rueda: más tensión, más salida.'],['estudio','Usa «Enviar acordes a Estudio» para llevarte la rueda.'],['atlas','¿En qué estilo suena esto? Pruébalo con varios.']],
    termograma:[['estudio','Usa «Enviar acordes a Estudio» para llevarte la frase.'],['armonia','Mira de qué escala salen esos acordes.'],['bitacora','Apunta a qué te ha sonado esa curva.']],
    atlas:[['estudio','Usa «Enviar ritmo a Estudio» en la ficha para llevarte el patrón.'],['armonia','Busca la escala que pide este estilo.'],['coetus','Saca de oído una de las canciones recomendadas.']],
    biblioteca:[['teleprompter','Mira cómo mide lo que has escrito y cántalo.'],['bitacora','Guarda los recortes que se han quedado fuera.'],['armonia','Ponle dos acordes y a ver dónde cae el estribillo.']],
    teleprompter:[['estudio','Ábrelo desde el Estudio y graba la voz con la letra delante.'],['biblioteca','¿Falta un verso? Róbalo.'],['revision','Graba un ensayo y escúchalo con preguntas.']],
    bitacora:[['estudio','Abre tu nota y pulsa «Enviar voz a Estudio» para usar la grabación.'],['teleprompter','¿Es una letra? Llévala y cántala.'],['biblioteca','Pásala por una máquina a ver qué sale.']]
  };
  const m = location.pathname.match(/apps\/([a-z]+)\//), yo = m && m[1];
  if(!yo || !SIGUE[yo]) return;
  const css = document.createElement('style');
  css.textContent = `.lab-sigue{margin-top:clamp(40px,6vw,72px);border-top:1.5px solid var(--tinta);padding-top:22px}
.lab-sigue h2{font:400 clamp(1.8rem,4vw,2.6rem)/.95 var(--display);text-transform:uppercase}
.lab-sigue h2 i{font:italic 400 .8em var(--serif);text-transform:none;color:var(--tomate)}
.lab-sigue div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px;margin-top:14px}
.lab-sigue a{display:grid;gap:4px;align-content:start;padding:14px;border:1.5px solid var(--tinta);background:var(--papel);text-decoration:none;box-shadow:4px 4px 0 var(--tinta);transition:transform .15s,background .15s}
.lab-sigue a:hover{background:var(--mostaza);color:#17140f;transform:translate(-2px,-2px) rotate(-.6deg)}
.lab-sigue a b{font:400 1.5rem/1 var(--display);text-transform:uppercase;color:var(--tomate)}
.lab-sigue a:hover b{color:#17140f}
.lab-sigue a span{font-size:1rem;line-height:1.35}
.lab-sigue a small{font:600 .86rem var(--mono);letter-spacing:.07em;text-transform:uppercase;opacity:.7}
.lab-sigue + .lab-pie{margin-top:36px}`;
  document.head.appendChild(css);
  const s = document.createElement('section');
  s.className = 'lab-sigue'; s.setAttribute('aria-label', 'A dónde seguir');
  s.innerHTML = '<h2>Y ahora, <i>¿qué?</i></h2><div>' + SIGUE[yo].map(([id, t]) => `<a href="../${id}/index.html"><small>${APPS[id][1]}</small><b>${APPS[id][0]}</b><span>${t}</span></a>`).join('') + '</div>';
  const poner = () => { const pie = document.querySelector('.lab-pie'); if(pie) pie.parentNode.insertBefore(s, pie); };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poner); else poner();
})();
