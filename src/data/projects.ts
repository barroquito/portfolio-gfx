export type Project = {
  slug: string; number: string; title: string; subtitle: string; description: string; category: 'Identidad' | 'Campañas' | 'Personal';
  record: { color: string; ink: string; label: string };
  context: string; scope: string[]; intro: string; challenge: string; approach: string;
  contribution: string; theme: string; original: boolean; gallery: {src: string; alt: string; caption: string}[];
  cover?: string;
  story?: { title: string; text: string }[];
};

export const projects: Project[] = [

{
  "slug": "li-onna",
  "number": "01",
  "title": "Li-Onna",
  "subtitle": "Una marca, distintas ocasiones.",
  "description": "Una marca, distintas ocasiones.",
  "context": "Mandala Group · Restaurante",
  "scope": [
    "Dirección de arte",
    "Redes sociales",
    "Eventos",
    "Impresos"
  ],
  "record": {
    "color": "#f5eedb",
    "ink": "#294580",
    "label": "RESTAURANTE · IDENTIDAD Y EVENTOS"
  },
  "cover": "/images/record-covers/li-onna.webp",
  "theme": "li-onna",
  "original": false,
  "intro": "Li-Onna es un restaurante japonés con alma latina. Llevo su comunicación de cada semana, con carruseles, stories, reels y mailings, y los momentos especiales del año: las Daruma Nights, el segundo aniversario, una cata de sake y un ronqueo de atún.",
  "challenge": "Cada ocasión necesitaba su propio carácter y una relación reconocible con la identidad del restaurante.",
  "approach": "Los impresos habituales, la tarjeta regalo y el aniversario comparten papel claro, azul e ilustración de línea fina. El sello del aniversario resume los dos años en una sola cifra. Para la cata y el ronqueo usé un rojo y un motivo propios sin salir del tono editorial de Li-Onna.",
  "contribution": "Diseñé el logotipo de la cata y el del ronqueo, el sello del aniversario y las piezas digitales e impresas de Li-Onna: menús, tarjetas, portacuentas y posavasos.",
  "gallery": [
{
    "src": "/images/portfolio-mockups/f1-li-onna-portacuentas.jpg",
    "alt": "Portacuentas de Race Weekend para Li-Onna",
    "caption": "Li-Onna · Portacuentas · Mockup"
},
    {
      "src": "/images/mandala/li-onna-sello-aniversario.webp",
      "alt": "Sello azul con un 2 para el segundo aniversario de Li-Onna",
      "caption": "Aniversario · Sello"
    },
    {
      "src": "/images/mandala/li-onna-gift-card.webp",
      "alt": "Tarjeta regalo azul de Li-Onna con la sala ilustrada en línea",
      "caption": "Tarjeta regalo"
    },
    {
      "src": "/images/portfolio-mockups/li-onna-impresos-de-mesa.jpg",
      "alt": "Marcapáginas, portacuentas y pegatinas de Li-Onna",
      "caption": "Impresos de mesa · Mockup"
    },
    {
      "src": "/images/portfolio-mockups/li-onna-cata-de-sake.jpg",
      "alt": "Cartel y flyer de la cata de sake de Li-Onna",
      "caption": "Cata de sake · Mockup"
    },
    {
      "src": "/images/mandala/li-onna-menu-ronqueo.webp",
      "alt": "Menú del ronqueo de atún de Li-Onna con logotipo caligráfico azul",
      "caption": "Ronqueo · Menú"
    }
  ],
  "category": "Identidad"
},
{
  "slug": "one-more",
  "number": "02",
  "title": "One More",
  "subtitle": "Identidad para una noche de los 2000.",
  "description": "Identidad para una noche de los 2000.",
  "context": "Mandala Group · Club",
  "scope": [
    "Identidad visual",
    "Brandbook",
    "Impresos"
  ],
  "record": {
    "color": "#1644aa",
    "ink": "#fff9ec",
    "label": "NIGHT CULTURE / 2000s"
  },
  "cover": "/images/record-covers/one-more.webp",
  "theme": "one-more",
  "original": false,
  "intro": "One More es la evolución de Fenómeno. La música de los 2000 dio el punto de partida para construir la identidad de una nueva noche, y desde septiembre llevo también su comunicación.",
  "challenge": "El cambio de nombre necesitaba un lenguaje que tuviera relación con lo que suena en el local y funcionara en soportes físicos y digitales.",
  "approach": "El brandbook parte de la cultura pop de los 2000 y de su lado más táctil: CDs, stickers, recortes de revista. Define tres perfiles de público, frases propias como “One more never hurt”, un logotipo en positivo y negativo, un destello como isotipo y una paleta de azul, amarillo, rojo, rosa y verde. Después lo llevé a vouchers, menús, stickers, a un PVC compartido con Sala de Despecho y a campañas como Halloween o Navidad.",
  "contribution": "Desarrollé íntegramente el brandbook de One More, del concepto a las aplicaciones, y diseño su comunicación digital e impresa.",
  "gallery": [
    {
      "src": "/images/mandala/one-more-brandbook-look-and-feel.webp",
      "alt": "Página Look & Feel del brandbook de One More con recortes de cultura pop de los 2000",
      "caption": "Brandbook · Look & Feel"
    },
    {
      "src": "/images/mandala/one-more-brandbook-logotipo.webp",
      "alt": "Logotipo de One More en positivo sobre amarillo y en negativo sobre azul",
      "caption": "Brandbook · Logotipo"
    },
    {
      "src": "/images/mandala/one-more-brandbook-color.webp",
      "alt": "Paleta de One More: azul, amarillo, rojo, rosa y verde",
      "caption": "Brandbook · Color"
    },
    {
      "src": "/images/mandala/one-more-brandbook-stickers.webp",
      "alt": "Stickers de One More: smiley, CD, etiqueta Hello I'm a banger y micrófono",
      "caption": "Brandbook · Stickers"
    },
    {
      "src": "/images/portfolio-mockups/one-more-vouchers.jpg",
      "alt": "Dos vouchers de One More sobre una superficie azul",
      "caption": "Vouchers · Mockup"
    },
    {
      "src": "/images/portfolio-mockups/one-more-pvc-bano.jpg",
      "alt": "PVC de One More y Sala de Despecho recreado en un baño",
      "caption": "Vente pa’ One More · Mockup"
    }
  ],
  "category": "Identidad"
},
{
    slug: 'bulk', number: '03', title: 'BULK', subtitle: 'Comer bien. Sin bajar el volumen.',
    description: 'Mi proyecto de fin de grado: una marca de alimentación saludable llevada al naming, la identidad y el packaging.',
    record: {color:'#a7c6c0',ink:'#25251f',label:'IDENTIDAD CON ACTITUD'},
    category: 'Identidad', context: 'Proyecto de fin de grado · UDIT',
    scope: ['Concepto', 'Naming', 'Identidad visual', 'Packaging'], cover: '/images/record-covers/bulk.webp', theme: 'bulk', original: true,
    intro: 'BULK nació como mi proyecto de fin de grado en UDIT. Quería diseñar una marca de alimentación saludable con un lenguaje más directo, que pudiera conectar con un público joven sin parecerse a todas las demás.',
    challenge: 'Muchas marcas de este sector recurren a colores suaves y mensajes muy parecidos. Me interesaba probar otra vía: hablar de comer bien con más energía y algo de humor.',
    approach: 'Trabajé el nombre, el tono y la identidad como partes de una misma idea. Después los llevé al packaging y a distintas aplicaciones para ver cómo funcionaban juntos.',
    contribution: 'Desarrollé el concepto, el naming, la identidad visual, el tono de voz y las aplicaciones. Es un proyecto académico; las imágenes muestran las piezas que preparé para presentarlo.',
    gallery: [
      {src:'/images/bulk-drink.webp', alt:'Vaso Berry Recovery de BULK, aplicación de la identidad al packaging', caption:'01 — Packaging / Berry Recovery'},
      {src:'/images/bulk-billboard.webp', alt:'Aplicación de la campaña BULK en un soporte de publicidad exterior', caption:'02 — La identidad en la calle'},
      {src:'/images/bulk-burger.webp', alt:'Pieza gráfica de BULK con una hamburguesa como protagonista', caption:'03 — Producto y lenguaje de marca'},
      {src:'/images/bulk-bag.webp', alt:'Aplicación de la identidad de BULK a una mochila', caption:'04 — La marca fuera del packaging'},
      {src:'/images/bulk-hero.webp', alt:'Mockup de una valla de BULK en una fachada con el mensaje Double is Better', caption:'05 — Publicidad exterior / Double is Better'},
      {src:"/images/bulk-valla-edificio.webp", alt:"Valla de BULK en la esquina de un edificio", caption:"06 — Publicidad exterior / Valla en fachada"},
      {src:"/images/bulk-cartel-suelo.webp", alt:"Cartel de BULK sobre el pavimento", caption:"07 — Campaña / Cartel"},
      {src:"/images/bulk-valla-palmeras.webp", alt:"Valla verde de BULK entre palmeras", caption:"08 — Publicidad exterior / Valla entre palmeras"},
      {src:"/images/bulk-bowl.webp", alt:"Bowl de BULK sobre una mesa oscura", caption:"09 — Producto / Bowl"},
      {src:"/images/bulk-gorra.webp", alt:"Gorra negra de BULK con el lema Protein Staff", caption:"10 — Uniforme / Protein Staff"},
      {src:"/images/bulk-local-interior.webp", alt:"Interior del local BULK con un mostrador verde", caption:"11 — Espacio / Interior del local"},
      {src:"/images/bulk-local-fachada.webp", alt:"Fachada del local BULK vista desde la calle", caption:"12 — Espacio / Fachada"},
      {src:"/images/bulk-packaging.webp", alt:"Bolsa de papel de BULK con el mensaje Engullir y repetir", caption:"13 — Packaging / Engullir y repetir"},
      {src:"/images/bulk-pizza.webp", alt:"Pizza en una escena con una nevera abierta", caption:"14 — Producto / Pizza"},
      {src:"/images/bulk-stand.webp", alt:"Stand de BULK con iluminación verde", caption:"15 — Espacio / Stand"},
    ]
  },
{
  "slug": "houdinni",
  "number": "04",
  "title": "Houdinni",
  "subtitle": "Un club de Serrano con el metro de Nueva York como referencia.",
  "description": "Un club de Serrano con el metro de Nueva York como referencia.",
  "context": "Mandala Group · Club",
  "scope": [
    "Aplicaciones de marca",
    "Piezas animadas",
    "Impresos"
  ],
  "record": {
    "color": "#202020",
    "ink": "#fff",
    "label": "ANIVERSARIO"
  },
  "cover": "/images/record-covers/houdinni.webp",
  "theme": "houdinni",
  "original": false,
  "intro": "Houdinni es un club en Serrano 41, en Madrid, que toma como referencia el metro de Nueva York. Para el local hice line-ups animados, el escudo de Houdinni University, las piezas del primer aniversario y la producción de F1 Week.",
  "challenge": "La identidad tenía que reconocerse igual en una story que en un rótulo, una botella metálica o una pulsera.",
  "approach": "El escudo convierte un vagón de metro en emblema universitario. En el aniversario, el rótulo iluminado contrasta el nombre con la firma y el grabado traslada la misma composición a una botella metálica.",
  "contribution": "Diseñé el escudo, las aplicaciones de aniversario y las piezas animadas y físicas que se muestran en este caso.",
  "gallery": [
{
    "src": "/images/portfolio-mockups/f1-houdinni-pulsera.jpg",
    "alt": "Pulsera roja y negra de F1 Week para Houdinni",
    "caption": "Houdinni · Pulsera · Mockup"
},
{
    "src": "/images/portfolio-mockups/f1-houdinni-cartel-y-mapa.jpg",
    "alt": "Cartel y mapa de F1 Week para Houdinni",
    "caption": "Houdinni · Cartel y mapa · Mockup"
},
{
    "src": "/images/mandala/f1-houdinni-fotomaton.webp",
    "alt": "Mono de piloto rojo y negro de Houdinni montado como fotomatón",
    "caption": "Houdinni · Fotomatón · Mockup"
},
    {
      "src": "/images/mandala/houdinni-escudo-university.webp",
      "alt": "Escudo rojo de Houdinni University con un vagón de metro en el centro",
      "caption": "Houdinni University · Escudo"
    },
    {
      "src": "/images/portfolio-mockups/houdinni-lightbox-aniversario.jpg",
      "alt": "Rótulo iluminado del primer aniversario de Houdinni",
      "caption": "Lightbox · Mockup"
    },
    {
      "src": "/images/portfolio-mockups/houdinni-grabado-aniversario.jpg",
      "alt": "Botella negra con el grabado del aniversario de Houdinni",
      "caption": "Grabado de aniversario · Mockup"
    }
  ],
  "category": "Identidad"
},
{
  "slug": "sala-de-despecho",
  "number": "05",
  "title": "Sala de Despecho",
  "subtitle": "Una gráfica de barra para (des)ahogar tus penas.",
  "description": "Una gráfica de barra para (des)ahogar tus penas.",
  "context": "Mandala Group · Bar y discoteca",
  "scope": [
    "Diseño gráfico",
    "Impresos"
  ],
  "record": {
    "color": "#244239",
    "ink": "#fff",
    "label": "IMPRESOS"
  },
  "cover": "/images/record-covers/sala-de-despecho.webp",
  "theme": "sdd",
  "original": false,
  "intro": "Sala de Despecho lleva el humor y el desamor a la barra, en Madrid, en un pop-up de verano en Marbella y en Barcelona. Es la marca del grupo con más contenido semanal: carruseles de fiesta casi a diario, historias y mailings, además de vinilos, abanicos y vales para el local.",
  "challenge": "Cada pieza tenía que sonar a despecho, también cuando incluía a una marca invitada como Maestro Dobel.",
  "approach": "El abanico resume el tono de la marca en una frase de cantina. La portada del menú Dobel usa verde menta, tipografía cálida y una botella central. Las prendas de la campaña de carreras se muestran en F1 Week.",
  "contribution": "Diseñé el abanico, la portada del menú Dobel y las piezas de Sala de Despecho que se muestran en F1 Week.",
  "gallery": [
{
    "src": "/images/portfolio-mockups/f1-sdd-polo.jpg",
    "alt": "Frente y espalda del polo de Sala de Despecho",
    "caption": "Sala de Despecho · Polo · Mockup"
},
    {
      "src": "/images/mandala/sdd-abanico.webp",
      "alt": "Abanico rojo de Sala de Despecho con la frase Todos con España y adiós al wey que engaña",
      "caption": "Abanico"
    },
    {
      "src": "/images/portfolio-mockups/sala-de-despecho-menu-dobel.jpg",
      "alt": "Portada verde del menú Maestro Dobel sobre una barra",
      "caption": "Menú Dobel · Mockup"
    }
  ],
  "category": "Identidad"
},
  {
  "slug": "bonbonniere",
  "number": "06",
  "title": "Bonbonniere",
  "subtitle": "Programación musical en movimiento.",
  "description": "Line-ups, motion e impresos para un club de Marbella.",
  "category": "Campañas",
  "record": {
    "color": "#171717",
    "ink": "#eeeeee",
    "label": "BONBONNIERE / MOTION"
  },
  "context": "Mandala Group · Club en Marbella",
  "scope": [
    "Motion",
    "Redes sociales",
    "Impresos"
  ],
  "intro": "Bonbonniere es un club de Marbella con DJs internacionales. Cada noche se anunciaba con su propio kit: story estática y animada, flyer A6, pantallas y adaptaciones para web.",
  "challenge": "El nombre del artista tenía que mandar en cada pieza sin que el club perdiera su firma.",
  "approach": "Retrato en primer plano, luz roja y el logotipo del club arriba, con una tipografía distinta para cada artista. El mismo ambiente pasa a los posavasos y a los carteles del local.",
  "contribution": "Diseñé y animé las piezas de artistas como Hugel, Marco Carola, Lee Burridge y los Residents, además de impresos para el club.",
  "cover": "/images/record-covers/bonbonniere.webp",
  "theme": "bonbonniere",
  "original": false,
  "gallery": [
    {
      "src": "/images/mandala/bonbonniere-hugel.webp",
      "alt": "Story de Bonbonniere para Hugel el 17 de julio",
      "caption": "Hugel · Story"
    },
    {
      "src": "/images/mandala/bonbonniere-posavasos.webp",
      "alt": "Posavasos granate de Bonbonniere con el lema Low lights, long nights",
      "caption": "Posavasos"
    }
  ]
},
{
    slug: 'sobre-mi', number: '', title: 'Sobre mí', subtitle: 'Una forma de mirar.',
    description: 'Soy Jorge Pindado. Diseño desde la curiosidad y me interesa cómo una idea acaba tomando forma.',
    record: {color:'#ce3024',ink:'#f5f4ef',label:'JORGE PINDADO / DISEÑO GRÁFICO'},
    category: 'Personal', context: 'Jorge Pindado', scope: [], theme: 'personal', original: true,
    intro: 'Soy Jorge Pindado, diseñador gráfico en Madrid. Me gusta entender de dónde sale una idea y seguir con ella hasta que se puede ver, tocar o usar.',
    challenge: '', approach: '', contribution: '',
    story: [
      {title:'', text:'Me reconozco en las ganas de probar otra versión aunque la primera ya funcione. A veces el cambio está en algo pequeño: mover un texto, bajar un poco la luz o quitar un elemento que lleva ahí desde el principio. Cuando acierto, la pieza se entiende mejor y se parece más a lo que quería decir.'},
      {title:'', text:'Diseñé mi firma porque quería que mi nombre se sintiera mío también al verlo. En este portfolio me interesaba que elegir un trabajo tuviera algo del gesto de sacar un disco de su funda. Me gusta ese momento en el que puedes acercarte a un objeto y descubrir un detalle a tu ritmo. Es una forma de mirar que también intento llevar a mis proyectos.'},
      {title:'', text:'En Good Rebels trabajé como director de arte junior. En Mandala Group diseño para ocho marcas de restauración y ocio nocturno a la vez, cada una con su propio lenguaje. Hago desde las redes de cada semana hasta menús, vinilos y la producción de un evento, y en One More también creé la marca.'},
      {title:'', text:'En el trabajo disfruto al pasar de una idea a sus aplicaciones. Una identidad cambia cuando sale de la pantalla y tiene que funcionar en un envase, una publicación o un evento. Ahí aparecen preguntas que el primer boceto no tenía, y esa parte del proceso es la que más me interesa.'},
    ],
    gallery: []
  }

];

export const recordProjects = projects.filter(project => project.category !== 'Personal');
export const projectIndex = projects.filter(project => project.category !== 'Personal');
