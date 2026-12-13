/* =====================================================================
   LABORATORIO ALTILLO · contenido de cada sesión
   ---------------------------------------------------------------------
   Este es el ÚNICO archivo que hay que tocar para subir material.
   Cada sesión tiene:
     videos  -> grabaciones (YouTube oculto, Vimeo o Drive): {t, url, dur}
     pdfs    -> documentos:                                  {t, url, pags}
     textos  -> apuntes escritos aquí mismo:                 {t, html}
     fisico  -> material que se entrega en clase:            {t, desc, pdf}
   Las apps NO van por sesión: están en "herramientas" (al final), un cajón
   fijo que se ve abierto durante todo el curso, en la landing y en cada sesión.
     herramientas -> {t, url, desc, para, estado}  (estado: '' | 'En obras' | 'Próximamente')
   Si un "url" está vacío, la página lo muestra como "pendiente de subir".
   El contenido de las sesiones es de EJEMPLO; las herramientas son las de verdad.
   ===================================================================== */
window.ALTILLO_LAB = {
  bloques: {
    arraigo: { nombre: 'Arraigo',          color: '#E8694F', tinta: '#17140f', figura: 'figura-burro.webp',
               gancho: 'Tu abuela también hacía producción musical. Sin saberlo.',
               desc: 'Lo que traes de casa, de tu sitio y de las músicas de raíz que te rodean, como punto de partida para canciones de hoy. No es una clase de folclore: es escuchar de dónde vienes y crear desde ahí.',
               tellevas: 'un tema con raíz', tocamos: 'escucha, ritmo, sampleo y voz' },
    deseo:   { nombre: 'Deseo',            color: '#F5B700', tinta: '#17140f', figura: 'figura-cerdita.webp',
               gancho: 'Aquí se viene a querer cosas en voz alta.',
               desc: 'Escuchamos canciones que desean fuerte, desmontamos cómo lo hacen y escribes la tuya desde ahí.',
               tellevas: 'una primera maqueta', tocamos: 'melodía, motivo y forma' },
    contra:  { nombre: 'Contradicción',    color: '#d4261a', tinta: '#ede5d0', figura: 'figura-mono.webp',
               gancho: 'Si no te contradices, no estás escribiendo.',
               desc: 'Lo que chirría también se compone. Jugamos con el contraste entre lo que dices y cómo suena.',
               tellevas: 'producción cerrada', tocamos: 'arreglo, tensión y mezcla' },
    cierre:  { nombre: 'Ensayo y muestra', color: '#17140f', tinta: '#ede5d0', figura: 'figura-sillon.webp',
               gancho: 'Del altillo al escenario.',
               desc: 'Un ensayo general y una noche para enseñar todo lo que ha salido del laboratorio, con público y sin red.',
               tellevas: '', tocamos: '' }
  },
  sesiones: [
    { n: 1, bloque: 'arraigo', fecha: '2027-01-13', titulo: 'De dónde vengo',
      resumen: 'Abrimos el arraigo: nos conocemos y ponemos sobre la mesa las músicas que cada persona trae.',
      videos: [{ t: 'Grabación de la sesión 1', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Mapa de mis músicas (plantilla)', url: '', pags: 2 }],
      textos: [{ t: 'Apuntes', html: '<p>Antes de escribir, escucha. Antes de escuchar, respira. Apunta en la bitácora tres sonidos que te recuerden a casa.</p>' }],
      fisico: [{ t: 'Cuaderno del altillo', desc: 'Lo repartimos en la primera clase.', pdf: '' }] },

    { n: 2, bloque: 'arraigo', fecha: '2027-01-20', titulo: 'Recoger, ordenar, mezclar',
      resumen: 'Traemos sonidos, palabras y grabaciones y les ponemos reglas de juego para convertirlos en ritmo.',
      videos: [{ t: 'Grabación de la sesión 2', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Sonidos del grupo (carpeta)', url: '', pags: null }],
      textos: [],
      fisico: [] },

    { n: 3, bloque: 'arraigo', fecha: '2027-01-27', titulo: 'La voz que traes',
      resumen: 'Una tarde más pausada: voz, letra y lo que te mueve, para cerrar el primer esbozo de canción.',
      videos: [{ t: 'Grabación de la sesión 3', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Referencias de la sesión', url: '', pags: null }],
      textos: [],
      fisico: [{ t: 'Textos para intervenir', desc: 'Letras y textos encontrados para reescribir a tu manera.', pdf: '' }] },

    { n: 4, bloque: 'deseo', fecha: '2027-02-03', titulo: 'Querer en voz alta',
      resumen: 'Arrancamos escuchando canciones que desean fuerte y buscando qué quieres decir tú antes de buscar cómo.',
      videos: [{ t: 'Grabación de la sesión 4', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Playlist comentada: canciones que desean', url: '', pags: 4 }],
      textos: [{ t: 'Apuntes', html: '<p>Una canción empieza por un deseo concreto, no por un tema. Esta semana: escribe tres frases que empiecen por <em>quiero</em> y que te dé vergüenza leer en voz alta.</p>' }],
      fisico: [] },

    { n: 5, bloque: 'deseo', fecha: '2027-02-10', titulo: 'Melodía y motivo',
      resumen: 'Del tarareo a la melodía: cómo un motivo pequeño sostiene una canción entera.',
      videos: [{ t: 'Grabación de la sesión 5', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Plantilla de maqueta para tu DAW', url: '', pags: 2 }],
      textos: [{ t: 'Ejercicio', html: '<p>Coge una de tus frases de <em>quiero</em> y cántala de tres maneras distintas. Quédate con la que te incomode menos.</p>' }],
      fisico: [] },

    { n: 6, bloque: 'deseo', fecha: '2027-02-17', titulo: 'Grabar la primera maqueta',
      resumen: 'Cerramos el segundo concepto con una maqueta grabada, aunque sea con el móvil.',
      videos: [{ t: 'Grabación de la sesión 6', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Stems de ejemplo (carpeta)', url: '', pags: null }],
      textos: [],
      fisico: [{ t: 'Hoja de escucha', desc: 'Para escuchar las maquetas del grupo con oído de productora.', pdf: '' }] },

    { n: 7, bloque: 'contra', fecha: '2027-02-24', titulo: 'Lo que chirría',
      resumen: 'Cuando la letra dice una cosa y la música otra, pasa algo interesante.',
      videos: [{ t: 'Grabación de la sesión 7', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Ejercicios de contradicción', url: '', pags: 3 }],
      textos: [],
      fisico: [] },

    { n: 8, bloque: 'contra', fecha: '2027-03-03', titulo: 'Arreglo y tensión',
      resumen: 'Cómo crear y soltar tensión con el arreglo.',
      videos: [{ t: 'Grabación de la sesión 8', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Proyecto de arreglo', url: '', pags: null }],
      textos: [],
      fisico: [] },

    { n: 9, bloque: 'contra', fecha: '2027-03-10', titulo: 'Tesis y mezcla',
      resumen: 'Cada persona enseña lo que ha investigado y aprendemos lo justo de mezcla para que tu tema suene a tema.',
      videos: [{ t: 'Grabación de la sesión 9', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Plantilla de mezcla', url: '', pags: null }],
      textos: [],
      fisico: [{ t: 'Chuleta de mezcla', desc: 'Una hoja para tener al lado del ordenador.', pdf: '' }] },

    { n: 10, bloque: 'cierre', fecha: '2027-03-17', titulo: 'Ensayo general',
      resumen: 'Pasamos la muestra de principio a fin.',
      videos: [{ t: 'Grabación del ensayo', url: '', dur: '2 h' }],
      pdfs:   [{ t: 'Hoja de ruta de la muestra', url: '', pags: 2 }],
      textos: [],
      fisico: [{ t: 'Setlist y escaleta', desc: 'La llevas en el bolsillo la noche de la muestra.', pdf: '' }] },

    { n: 11, bloque: 'cierre', fecha: '2027-03-24', fechaPorConfirmar: true, titulo: 'Muestra final',
      resumen: 'La noche de enseñar lo que ha salido del altillo. Chulona Mía o Bella Bestia, por confirmar.',
      videos: [{ t: 'La muestra entera', url: '', dur: '' }],
      pdfs:   [{ t: 'Fotos de la muestra (carpeta)', url: '', pags: null }],
      textos: [],
      fisico: [] }
  ],
  /* TEMARIO PÚBLICO (temario.html) -------------------------------------------
     Es un temario de forma, no de recetas: cuenta qué tipo de juego y qué objetivo
     tiene cada sesión, sin nombres de piezas, estilos ni técnicas concretas.
       juegos  -> los cuatro tipos de juego (gérmenes):  {nombre, que, sale}
       tarde   -> una tarde tipo de 18 a 21 h por franjas: {de, a, nombre, que, objetivo}
       temario -> una ficha por sesión: {n, titulo, objetivo, juego, trabajamos: [], tellevas}
     Lo que se deje vacío no se pinta.
     ------------------------------------------------------------------------ */
  juegos: [
    { nombre: 'Estímulo', que: 'Juegos para abrir la cabeza: sonoros, teatrales, con imágenes, objetos o situaciones. No buscan un resultado, buscan despertar.', sale: 'ideas sueltas y ganas' },
    { nombre: 'Organizativo', que: 'Juntar, mezclar y ordenar materiales (palabras, sonidos, textos encontrados) con reglas o al azar, hasta que aparecen pautas para escribir y producir.', sale: 'pautas y bocetos' },
    { nombre: 'Investigativo', que: 'Tirar de un hilo: de dónde viene una música, un ritmo, una palabra o una historia de familia. Aprendemos un método para ordenar lo que encuentras.', sale: 'una pequeña tesis (y, si llega, una canción)' },
    { nombre: 'Dramático', que: 'Más pausado. Partimos de una emoción o de algo que te ha pasado esta semana y lo llevamos a verso, melodía, riff o ritmo.', sale: 'material con verdad' }
  ],
  tarde: [
    { de: '18:00', a: '18:20', nombre: 'Llegar y despertar', que: 'Calentamos cuerpo, voz y oído con juegos cortos.', objetivo: 'soltar el día y ponernos en el mismo pulso' },
    { de: '18:20', a: '18:50', nombre: 'Escucha con lupa', que: 'Escuchamos música juntas y desmontamos lo que pasa dentro.', objetivo: 'entender una decisión concreta: por qué esto funciona' },
    { de: '18:50', a: '19:40', nombre: 'El juego de la tarde', que: 'La dinámica principal de la sesión, según el tipo de juego que toque.', objetivo: 'generar material sin juzgarlo' },
    { de: '19:40', a: '19:50', nombre: 'Pausa', que: 'Agua, charla y estirar las piernas.', objetivo: 'respirar' },
    { de: '19:50', a: '20:35', nombre: 'Crear y producir', que: 'En parejas, en grupo o a solas, del material a la canción, con instrumentos, voz, ordenador y nuestras apps.', objetivo: 'dar un paso concreto: una letra, una melodía, un ritmo, una maqueta' },
    { de: '20:35', a: '20:55', nombre: 'Enseñar y escuchar', que: 'Ponemos en común lo que ha salido y nos devolvemos impresiones con cuidado.', objetivo: 'escuchar y que te escuchen' },
    { de: '20:55', a: '21:00', nombre: 'Bitácora y reto', que: 'Apuntamos lo que no se puede perder y te llevas un reto pequeño para la semana.', objetivo: 'que el laboratorio siga en tu casa' }
  ],
  temario: [
    { n: 1, titulo: 'De dónde vengo', juego: 'Estímulo', objetivo: 'Conocernos y poner sobre la mesa las músicas, sonidos y palabras que cada persona trae de casa.',
      trabajamos: ['Juegos de escucha y ritmo con el cuerpo', 'Mapa personal de músicas', 'Arranca una investigación en grupo'], tellevas: 'tu mapa de músicas y un punto de partida' },
    { n: 2, titulo: 'Recoger, ordenar, mezclar', juego: 'Organizativo', objetivo: 'Convertir lo que hemos recogido (sonidos, palabras, grabaciones) en un primer material rítmico.',
      trabajamos: ['Reglas y azar para combinar materiales', 'Grabar con lo que haya, móvil incluido', 'Primeros bucles'], tellevas: 'un esbozo rítmico o sonoro' },
    { n: 3, titulo: 'La voz que traes', juego: 'Dramático', objetivo: 'Bajar el ritmo, escuchar lo que te mueve y darle voz y letra.',
      trabajamos: ['Voz y escritura desde una emoción', 'Juntar letra y ritmo', 'Escuchar al grupo'], tellevas: 'el primer esbozo de un tema con raíz' },
    { n: 4, titulo: 'Querer en voz alta', juego: 'Estímulo', objetivo: 'Nombrar lo que deseas y elegir algo que llevas tiempo queriendo explorar.',
      trabajamos: ['Juegos para decir lo que quieres', 'Escucha de canciones que desean fuerte', 'Cada persona elige su tema de investigación'], tellevas: 'tus frases de deseo y tu tema a investigar' },
    { n: 5, titulo: 'Melodía y forma', juego: 'Organizativo', objetivo: 'Pasar del tarareo a una melodía y de la melodía a una canción con forma.',
      trabajamos: ['Motivos pequeños que sostienen canciones', 'Restricciones como resorte', 'Estructura de la canción'], tellevas: 'una canción con principio y final' },
    { n: 6, titulo: 'Primera maqueta', juego: 'Dramático', objetivo: 'Grabar lo que tenemos, aunque no esté perfecto.',
      trabajamos: ['Grabación de voz e instrumentos', 'Producción básica en el ordenador', 'Escuchar maquetas con oído de productora'], tellevas: 'una primera maqueta' },
    { n: 7, titulo: 'Lo que chirría', juego: 'Estímulo', objetivo: 'Jugar con el contraste entre lo que dices y cómo suena, y mirar de frente lo que no te atrae.',
      trabajamos: ['Juegos de contraste', 'Cambiar el sentido de una canción sin cambiar la letra', 'Cada persona elige qué investigar a contracorriente'], tellevas: 'ideas a contracorriente' },
    { n: 8, titulo: 'Arreglo y tensión', juego: 'Organizativo', objetivo: 'Aprender a crear y soltar tensión con el arreglo.',
      trabajamos: ['Quitar, mover y repetir', 'Tensión y descanso', 'Arreglos en grupo'], tellevas: 'un arreglo de tu tema' },
    { n: 9, titulo: 'Tesis y mezcla', juego: 'Investigativo', objetivo: 'Enseñar lo que ha salido de tu investigación y dejar tu tema sonando a tema.',
      trabajamos: ['Presentación de las investigaciones', 'Mezcla para no ingenieros', 'Revisión de versiones'], tellevas: 'tu tesis y una producción cerrada' },
    { n: 10, titulo: 'Ensayo general', juego: 'Todo junto', objetivo: 'Pasar la muestra de principio a fin y ajustar lo que haga falta.',
      trabajamos: ['Orden y transiciones', 'Estar en escena', 'Sonido en directo'], tellevas: 'la muestra lista' },
    { n: 11, titulo: 'Muestra final', juego: 'Directo', objetivo: 'Enseñar al público todo lo que ha salido del laboratorio.',
      trabajamos: ['Concierto y presentación de lo creado'], tellevas: 'tus canciones fuera del altillo' }
  ],
  herramientas: [
    { t: 'Coetus', url: 'apps/coetus/index.html', para: 'Todo el curso',
      desc: 'Saca de oído melodías, ritmos y armonías y apúntalos en el minuto exacto de la grabación, con notación de verdad.' },
    { t: 'Revisión de canciones', url: 'apps/revision/index.html', para: 'De la primera maqueta a la muestra',
      desc: 'Sube cada versión de tu canción, deja apuntes en el minuto que quieras cambiar y lleva los pendientes a la siguiente.' },
    { t: 'Armonía con conejo', url: 'apps/armonia/index.html', para: 'Básico, medio y avanzado',
      desc: 'Círculo de quintas, escalas y los acordes que salen de cada una, con un conejo que salta por las notas.' },
    { t: 'Estudio', url: 'apps/estudio/index.html', para: 'Tu cuaderno de maquetas',
      desc: 'Graba por pistas, añade cuerdas y combina ritmos, voces y acordes. Lleva la mezcla a Revisión o a Cine.' },
    { t: 'Cine', url: 'apps/cine/index.html', para: 'Para componer con imágenes',
      desc: 'Monta los vídeos de tu móvil y toca la banda sonora mientras los ves.' },
    { t: 'Termograma', url: 'apps/termograma/index.html', para: 'Para elegir el color de un acorde',
      desc: 'Mapa de calor de los acordes, de los que descansan a los que piden salida, en piano y guitarra.' },
    { t: 'Atlas de estilos', url: 'apps/atlas/index.html', para: 'Para saber qué buscas',
      desc: 'Estilos con su patrón rítmico que suena, origen, armonía, referencias y emociones.' },
    { t: 'Biblioteca no creativa', url: 'apps/biblioteca/index.html', para: 'Para cuando no salga la letra',
      desc: 'Periódicos, prospectos, partes del tiempo e internet, con un botón de aleatoriedad y máquinas para cortar y tachar.' },
    { t: 'Teleprompter', url: 'apps/teleprompter/index.html', para: 'Para cantar sin papel',
      desc: 'La letra en grande y a tiempo con la música: con tu audio, siguiendo al Estudio o con reloj.' },
    { t: 'Bitácora', url: 'apps/bitacora/index.html', para: 'Para que no se escape ninguna idea',
      desc: 'Notas rápidas, escritura a mano, dibujos, fotos del cuaderno de papel, colores, sinestesias y un mapa de conexiones.' }
  ]
};
