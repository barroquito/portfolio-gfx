// The six discs of the home. JP-000 is About me (on the platter at load); JP-001..005 are cases.
// F1 Week and Noche regroup existing projects: gallery items named f1-* and chapters "f1-week" go to JP-002.
import { projects, type Project } from './projects';
import { projectMedia } from './project-media';
import { localizeMediaLabel, localizeProject } from './projects-en';
import { localize, type Language } from './language';

export type Piece = { kind: 'image' | 'video'; src: string; poster?: string; alt: string; caption: string };
export type Section = { title: string; text?: string; pieces: Piece[] };
export type StageCase = {
  code: string; title: string; subtitle: string; context: string; scope: string[];
  copy: { label: string; text: string }[]; sections: Section[];
};

const isF1 = (src: string) => src.includes('/f1-');

export function stageCases(language: Language): StageCase[] {
  const t = localize(language);
  const get = (slug: string) => localizeProject(projects.find(p => p.slug === slug)!, language);
  const pieces = (p: Project, f1: boolean): Piece[] => [
    ...p.gallery.filter(g => isF1(g.src) === f1).map(g => ({ kind: 'image' as const, src: g.src, alt: g.alt, caption: g.caption })),
    ...(projectMedia[p.slug] ?? [])
      .filter(c => (c.id === 'f1-week') === f1)
      .flatMap(c => c.pieces)
      .filter(m => m.kind === 'video')
      .map(m => ({ kind: 'video' as const, src: m.src, poster: m.poster, alt: localizeMediaLabel(m.label, language), caption: localizeMediaLabel(m.label, language) })),
  ];
  const labels = {
    intro: t('Contexto', 'Context'), challenge: t('Reto', 'Challenge'), approach: t('Enfoque', 'Approach'), contribution: t('Mi parte', 'My part'),
  };
  // Jorge executed pieces for Mandala Group's brands, interpreting each brand's language; the concept was not his.
  // Only BULK (his degree project) keeps its first-person challenge/approach.
  const role = {
    exec: t('Ejecuté piezas digitales y físicas interpretando el lenguaje visual de la marca.', 'I produced digital and physical pieces, interpreting the brand’s visual language.'),
    'li-onna': t('Llevo la comunicación semanal de Li-Onna y diseñé sus piezas de evento e impresas: el sello del aniversario, los logotipos de la cata y del ronqueo, menús, tarjetas y portacuentas. Cada una interpreta el lenguaje visual del restaurante.', 'I run Li-Onna’s weekly social content and designed its event and print pieces: the anniversary stamp, the sake tasting and tuna-carving logos, menus, cards and bill holders. Each one interprets the restaurant’s visual language.'),
    'one-more': t('Desarrollé íntegramente el brandbook de One More, del concepto al logotipo, la paleta y el tono, y diseño su comunicación digital e impresa: vouchers, menús, stickers, el PVC del baño y campañas como Halloween o Navidad.', 'I developed the One More brand book in full, from concept to logo, palette and voice, and I design its digital and print communication: vouchers, menus, stickers, the bathroom PVC sign and campaigns such as Halloween and Christmas.'),
  } as Record<string, string>;
  const copyOf = (p: Project) => (p.slug === 'bulk' ? (['intro', 'challenge', 'approach', 'contribution'] as const) : (['intro'] as const))
    .filter(k => p[k]).map(k => ({ label: labels[k], text: p[k] }))
    .concat(p.slug === 'bulk' ? [] : [{ label: labels.contribution, text: role[p.slug] ?? role.exec }]);
  const single = (code: string, slug: string): StageCase => {
    const p = get(slug);
    return { code, title: p.title, subtitle: p.subtitle, context: p.context, scope: p.scope, copy: copyOf(p), sections: [{ title: '', pieces: pieces(p, false) }] };
  };

  const brands = ['houdinni', 'sala-de-despecho', 'li-onna'].map(get);
  const f1: StageCase = {
    code: 'JP-002', title: 'F1 Week', context: t('Mandala Group · Una semana, tres marcas', 'Mandala Group · One week, three brands'),
    subtitle: t('Una misma semana, tres marcas.', 'One week, three brands.'),
    scope: [t('Dirección de arte', 'Art direction'), t('Impresos', 'Print'), t('Piezas animadas', 'Motion')],
    copy: [{ label: labels.intro, text: t(
      'Durante la semana de la Fórmula 1 tres locales del grupo cambiaron de piel. Cada marca respondió al evento con su propio lenguaje en lugar de uniformarse.',
      'During Formula 1 week three of the group’s venues changed skin. Each brand answered the event in its own language instead of falling into line.') },
    { label: labels.contribution, text: t(
      'Ejecuté las piezas digitales y físicas: cartel, mapa, pulsera, camiseta y fotomatón para Houdinni, logo y portacuentas para Li-Onna, mono y polo para Sala de Despecho. Cada una interpreta el lenguaje visual de su marca.',
      'I produced the digital and physical pieces: poster, map, wristband, T-shirt and photobooth for Houdinni, logo and bill holder for Li-Onna, overalls and polo for Sala de Despecho. Each one interprets its brand’s visual language.') }],
    sections: [
      { title: 'Houdinni', pieces: pieces(brands[0], true) },
      { title: 'Li-Onna', pieces: pieces(brands[2], true) },
      { title: 'Sala de Despecho', pieces: pieces(brands[1], true) },
    ].filter(s => s.pieces.length),
  };
  const night = ['houdinni', 'bonbonniere', 'sala-de-despecho'].map(get);
  const noche: StageCase = {
    code: 'JP-004', title: t('Noche', 'Night'), context: t('Mandala Group · Ocio nocturno', 'Mandala Group · Nightlife'),
    subtitle: t('Tres locales, tres noches distintas.', 'Three venues, three different nights.'),
    scope: [t('Dirección de arte', 'Art direction'), t('Piezas animadas', 'Motion'), t('Impresos', 'Print')],
    copy: [],
    sections: night.map(p => ({ title: p.title, text: `${p.intro} ${role.exec}`, pieces: pieces(p, false) })),
  };
  const about = get('sobre-mi');
  const aboutCase: StageCase = {
    code: 'JP-000', title: about.title, subtitle: about.subtitle, context: about.context, scope: [],
    copy: [{ label: '', text: about.intro }, ...(about.story ?? []).map(s => ({ label: s.title, text: s.text }))], sections: [],
  };
  return [aboutCase, single('JP-001', 'li-onna'), f1, single('JP-003', 'one-more'), noche, single('JP-005', 'bulk')];
}
