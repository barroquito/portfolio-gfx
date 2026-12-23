import type { Project } from './projects';
import type { Language } from './language';

type ProjectCopy = Pick<Project, 'subtitle' | 'description' | 'intro' | 'challenge' | 'approach' | 'contribution' | 'story'> & {
  title?: string;
};

const copy: Partial<Record<string, ProjectCopy>> = {
  'li-onna': {
    subtitle: 'One brand, different occasions.',
    description: 'One brand, different occasions.',
    intro: 'Li-Onna is a Japanese restaurant with a Latin soul. Beyond its menu, it has occasions of its own through the year: Daruma Nights, its anniversary, a sake tasting and a tuna-carving dinner.',
    challenge: 'Each occasion needed a character of its own and a recognizable connection to the restaurant’s identity.',
    approach: 'The brand works with light paper, blue ink and fine line illustration, in an editorial tone. The event pieces add a color and a motif of their own without leaving that language.',
    contribution: 'I designed the logos for Li-Onna’s events: the anniversary, the sake tasting, the tuna carving and the F1 Week Race Weekend. I also produced the weekly social content and the print pieces (menus, gift card, bill holders and coasters), interpreting the brand’s existing language.',
  },
  'one-more': {
    subtitle: 'A brand book for a 2000s-inspired night.',
    description: 'A brand book for a 2000s-inspired night.',
    intro: 'One More grew out of Fenómeno: a late-night venue that takes music from the 2000s as its starting point.',
    challenge: 'The new name needed a visual language rooted in the music played at the venue, with room to work across print and digital formats.',
    approach: 'The brand looks to 2000s pop culture and its tactile side: CDs, stickers, magazine cutouts, with a palette of blue, yellow, red, pink and green.',
    contribution: 'I designed the graphic and visual side of the brand book, working from the existing brand and logo. Since September I have produced its digital and print communication: vouchers, menus, stickers, the PVC sign shared with Sala de Despecho and campaigns such as Halloween and Christmas.',
  },
  bulk: {
    subtitle: 'Eat well. Keep the volume up.',
    description: 'My final degree project brought a healthy food brand to life through naming, visual identity and packaging.',
    intro: 'BULK began as my final degree project at UDIT. I wanted to design a healthy food brand with a direct voice that could connect with younger people and stand out in its category.',
    challenge: 'Many brands in this category use soft colors and sound alike. I wanted to talk about eating well with more energy and a sense of humor.',
    approach: 'I developed the name, voice and identity around a single idea, then applied them to packaging and other formats to see how they worked together.',
    contribution: 'I developed the concept, name, visual identity, tone of voice and applications. The images show the pieces I created to present this academic project.',
  },
  houdinni: {
    subtitle: 'A club on Serrano that takes the New York subway as its reference.',
    description: 'A club on Serrano that takes the New York subway as its reference.',
    intro: 'Houdinni is a club at Serrano 41 in Madrid that takes its cues from the New York subway.',
    challenge: 'The identity had to be just as recognizable in a story as on a sign, a metal bottle or a wristband.',
    approach: 'The brand brings New York subway aesthetics into the club, with red, black and uppercase sans-serif type.',
    contribution: 'I produced animated line-ups, the first-anniversary pieces and the F1 Week pieces, interpreting the club’s identity.',
  },
  'sala-de-despecho': {
    subtitle: 'Bar graphics for drowning your sorrows with a smile.',
    description: 'Bar graphics for drowning your sorrows with a smile.',
    intro: 'Sala de Despecho brings humor and heartbreak to the bar, with venues in Madrid and Barcelona and a summer pop-up in Marbella.',
    challenge: 'Every piece had to sound like heartbreak, even when it featured a guest brand such as Maestro Dobel.',
    approach: 'The brand speaks in cantina one-liners. The Dobel menu cover brings in the guest bottle with mint green and warm typography.',
    contribution: 'I produced its weekly social content, with carousels, stories and newsletters, and physical pieces such as vinyl decals, hand fans, vouchers, the Dobel menu cover and the F1 Week apparel.',
  },
  bonbonniere: {
    subtitle: 'A music lineup in motion.',
    description: 'Line-ups, motion and print for a club in Marbella.',
    intro: 'Bonbonniere is a club in Marbella with international DJs. Each night is announced with its own kit: static and animated story, A6 flyer, screens and web adaptations.',
    challenge: 'The artist’s name had to lead every piece without the club losing its signature.',
    approach: 'The brand’s system combines a close-up portrait, red light and the club logo at the top, with a different typeface for each artist.',
    contribution: 'I produced the Marco Carola pieces. For the rest of the lineup I made the format adaptations, the animated videos, the flyers and the club’s print.',
  },
  'sobre-mi': {
    title: 'About me',
    subtitle: 'A way of looking.',
    description: 'I’m Jorge Pindado, a graphic designer in Madrid. I like ideas that work beyond the screen.',
    intro: 'Jorge Pindado, graphic designer and art director in Madrid. Now at Mandala Group, previously at Good Rebels.',
    challenge: '',
    approach: '',
    contribution: '',
    story: [
      { title: 'Side A', text: 'Jorge Pindado, graphic designer and art director in Madrid. I studied Graphic Design at UDIT. I was a junior art director at Good Rebels, with Planet Fitness, Tent Hotels and Inta, and now I design for restaurants and clubs at Mandala Group. I rest easy once an idea leaves the screen and ends up as a package, a menu or a night out.' },
      { title: 'Side B', text: 'What doesn’t fit on a CV plays on this side. Music has the lead in one part of me, and I’m drawn to analogue things, to classics, to whatever spins and can be touched. I could have shown my projects in a grid. I’d rather you picked a record, dropped the needle and stayed a while.' },
    ],
  },
};

// Key the copy to the image filename so it follows the work when the gallery is reordered.
const galleryCopy: Partial<Record<string, [alt: string, caption: string]>> = {
  'f1-li-onna-portacuentas.jpg': ['Race Weekend bill holder for Li-Onna', 'Li-Onna · Bill holder · Mockup'],
  'li-onna-impresos-de-mesa.jpg': ['Li-Onna bookmarks, bill holders and stickers', 'Table stationery · Mockup'],
  'li-onna-cata-de-sake.jpg': ['Poster and flyer for Li-Onna’s sake tasting', 'Sake tasting · Mockup'],
  'one-more-vouchers.jpg': ['Two One More vouchers on a blue surface', 'Vouchers · Mockup'],
  'one-more-pvc-bano.jpg': ['One More and Sala de Despecho PVC sign shown in a bathroom', 'Vente pa’ One More · Mockup'],
  'bulk-drink.webp': ['BULK Berry Recovery cup showing the brand identity on packaging', '01 — Packaging / Berry Recovery'],
  'bulk-billboard.webp': ['BULK campaign on an outdoor advertising display', '02 — The identity on the street'],
  'bulk-burger.webp': ['BULK graphic featuring a burger', '03 — Product and brand language'],
  'bulk-bag.webp': ['Backpack with the BULK brand identity', '04 — The brand beyond packaging'],
  'bulk-hero.webp': ['Mockup of a BULK billboard on a building reading Double is Better', '05 — Outdoor advertising / Double is Better'],
  'bulk-valla-edificio.webp': ['BULK billboard on the corner of a building', '06 — Outdoor advertising / Building billboard'],
  'bulk-cartel-suelo.webp': ['BULK poster on the pavement', '07 — Campaign / Poster'],
  'bulk-valla-palmeras.webp': ['Green BULK billboard among palm trees', '08 — Outdoor advertising / Billboard among palms'],
  'bulk-bowl.webp': ['BULK bowl on a dark table', '09 — Product / Bowl'],
  'bulk-gorra.webp': ['Black BULK cap reading Protein Staff', '10 — Uniform / Protein Staff'],
  'bulk-local-interior.webp': ['BULK shop interior with a green counter', '11 — Space / Shop interior'],
  'bulk-local-fachada.webp': ['BULK storefront seen from the street', '12 — Space / Storefront'],
  'bulk-packaging.webp': ['BULK paper bag with the Spanish slogan Engullir y repetir', '13 — Packaging / Engullir y repetir (Devour and repeat)'],
  'bulk-pizza.webp': ['Pizza in front of an open fridge', '14 — Product / Pizza'],
  'bulk-stand.webp': ['BULK booth lit in green', '15 — Space / Booth'],
  'f1-houdinni-pulsera.jpg': ['Red and black F1 Week wristband for Houdinni', 'Houdinni · Wristband · Mockup'],
  'f1-houdinni-cartel-y-mapa.jpg': ['F1 Week poster and map for Houdinni', 'Houdinni · Poster and map · Mockup'],
  'houdinni-lightbox-aniversario.jpg': ['Illuminated Houdinni first-anniversary sign', 'Lightbox · Mockup'],
  'houdinni-grabado-aniversario.jpg': ['Black bottle with the Houdinni anniversary engraving', 'Anniversary engraving · Mockup'],
  'f1-sdd-polo.jpg': ['Front and back of the Sala de Despecho polo shirt', 'Sala de Despecho · Polo shirt · Mockup'],
  'sdd-abanico.jpg': ['Open Sala de Despecho folding fan on light paper', 'Folding fan · Mockup'],
  'sala-de-despecho-menu-dobel.jpg': ['Green Maestro Dobel menu cover on a bar', 'Dobel menu · Mockup'],
  'one-more-brandbook.jpg': ['Two printed pages of the One More brand book: Look & Feel and brand lines', 'Brand book · Mockup'],
  'li-onna-tarjeta-regalo.jpg': ['Blue Li-Onna gift card on light paper', 'Gift card · Mockup'],
  'li-onna-logos-evento.jpg': ['Four cards with Li-Onna event logos: anniversary, sake tasting, tuna carving and Race Weekend', 'Event logos · Mockup'],
  'li-onna-menu-ronqueo.jpg': ['Printed Li-Onna tuna-carving menu on light paper', 'Tuna carving · Menu · Mockup'],
  'bonbonniere-posavasos.jpg': ['Three maroon Bonbonniere coasters reading Low lights, long nights', 'Coaster · Mockup'],
  'li-onna-menu-daruma-affaire.jpg': ['Printed Daruma Nights menu with Affaire on a wooden table, with a candle and a glass behind', 'Daruma Nights × Affaire · Menu · Mockup'],
  'li-onna-posavasos.jpg': ['Li-Onna coaster under a glass on a wooden bar', 'Daruma coaster · Mockup'],
  'one-more-menu-cocteles.jpg': ['Pink One More cocktail menu on a dark bar next to a cocktail', 'Cocktail menu · Mockup'],
  'one-more-stickers.jpg': ['Two die-cut One More stickers: a heart-covered CD and a smiley face with a lifted corner', 'Stickers · Mockup'],
  'bonbonniere-menu-barra.jpg': ['Bonbonniere bar menu on a club bar under red light', 'Bar menu · Mockup'],
  'bonbonniere-moneda.jpg': ['Numbered Bonbonniere metal coins stacked under red light', 'Coins · Mockup'],
  'bonbonniere-cartel-vip.jpg': ['Bonbonniere A3 VIP poster on a wall', 'VIP poster · Mockup'],
  'bonbonniere-invitacion.jpg': ['Bonbonniere Open Evening invitation on a wooden table next to a glass', 'Open Evening invitation · Mockup'],
  'f1-houdinni-fotomaton.webp': ['Red and black Houdinni racing suit set up as a photo booth', 'Houdinni · Photo booth · Mockup'],
};

const mediaLabels: Partial<Record<string, string>> = {
  'Lee Burridge · 26 julio': 'Lee Burridge · 26 July',
  'Residents · 3 septiembre': 'Residents · 3 September',
  'Residents · 24 agosto': 'Residents · 24 August',
  'Marco Carola · 5 julio': 'Marco Carola · 5 July',
  'Reel de aniversario': 'Anniversary reel',
  'Felicitación de aniversario': 'Anniversary greeting',
  'Menú de aniversario': 'Anniversary menu',
  'Invitación a la cata': 'Tasting invitation',
  'Cata de sake · Motion 1': 'Sake tasting · Motion 1',
  'Cata de sake · Motion 2': 'Sake tasting · Motion 2',
  'Cata de sake · Motion 3': 'Sake tasting · Motion 3',
  'Cata de sake · Reel fotográfico': 'Sake tasting · Photo reel',
  'Visuales para pantallas': 'On-screen visuals',
  'Horario · Motion': 'Opening hours · Motion',
};

// Context and scope lines, shared by several projects. Words that read the same in English are left out.
const terms: Partial<Record<string, string>> = {
  'Mandala Group · Restaurante': 'Mandala Group · Restaurant',
  'Mandala Group · Bar y discoteca': 'Mandala Group · Bar and nightclub',
  'Mandala Group · Club en Marbella': 'Mandala Group · Club in Marbella',
  'Proyecto de fin de grado · UDIT': 'Final degree project · UDIT',
  'Dirección de arte': 'Art direction',
  'Redes sociales': 'Social media',
  'Eventos': 'Events',
  'Impresos': 'Print',
  'Brandbook': 'Brand book',
  'Diseño gráfico': 'Graphic design',
  'Concepto': 'Concept',
  'Identidad visual': 'Visual identity',
  'Aplicaciones de marca': 'Brand applications',
  'Piezas animadas': 'Motion',
};

export function localizeProject(project: Project, language: Language): Project {
  if (language === 'es') return project;
  const gallery = project.gallery.map(piece => {
    const translation = galleryCopy[piece.src.split('/').at(-1)!];
    if (!translation) return piece;
    const [alt, caption] = translation;
    return { ...piece, alt, caption };
  });
  const term = (text: string) => terms[text] ?? text;
  return { ...project, ...copy[project.slug], context: term(project.context), scope: project.scope.map(term), gallery };
}

export function localizeMediaLabel(label: string, language: Language) {
  return language === 'en' ? mediaLabels[label] ?? label : label;
}
