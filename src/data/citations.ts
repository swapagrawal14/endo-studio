/** Every textbook or paper a value in Endo Studio is taken from. */
export const SOURCES = {
  GROSSMAN: "Chandra BS, Gopikrishna V. Grossman's Endodontic Practice, 14th ed. Wolters Kluwer, 2020.",
  COHEN: "Berman LH, Hargreaves KM (eds). Cohen's Pathways of the Pulp, 12th ed. Elsevier, 2020.",
  INGLE: "Rotstein I, Ingle JI. Ingle's Endodontics, 7th ed. PMPH-USA, 2019.",
  STURDEVANT: "Ritter AV, Boushell LW, Walter R. Sturdevant's Art and Science of Operative Dentistry, 7th ed. Elsevier, 2019.",
  WHEELER: "Nelson SJ. Wheeler's Dental Anatomy, Physiology and Occlusion, 11th ed. Elsevier, 2020 (crown/root dimension tables).",
  VERTUCCI: 'Vertucci FJ. Root canal anatomy of the human permanent teeth. Oral Surg Oral Med Oral Pathol 1984;58:589-599.',
  KRASNER: 'Krasner P, Rankow HJ. Anatomy of the pulp-chamber floor. J Endod 2004;30:5-16.',
  SCHNEIDER: 'Schneider SW. A comparison of canal preparations in straight and curved root canals. Oral Surg 1971;32:271-275.',
  AAE: 'American Association of Endodontists. Glossary of Endodontic Terms, 10th ed., 2020, and AAE Consensus Conference diagnostic terminology (J Endod 2009;35:1634).',
  ISO3630: 'ISO 3630-1: Dentistry - Endodontic instruments - Part 1: General requirements (size, taper and colour coding).',
  KUTTLER: 'Kuttler Y. Microscopic investigation of root apexes. J Am Dent Assoc 1955;50:544-552.',
  RUBBERDAM: "Cohen's Pathways of the Pulp, 12th ed., chapter on tooth isolation; Grossman's Endodontic Practice, 14th ed., chapter on isolation of the field.",
} as const;

export type SourceId = keyof typeof SOURCES;

export const SOURCE_SHORT: Record<SourceId, string> = {
  GROSSMAN: 'Grossman 14e',
  COHEN: 'Cohen 12e',
  INGLE: 'Ingle 7e',
  STURDEVANT: 'Sturdevant 7e',
  WHEELER: 'Wheeler 11e',
  VERTUCCI: 'Vertucci 1984',
  KRASNER: 'Krasner & Rankow 2004',
  SCHNEIDER: 'Schneider 1971',
  AAE: 'AAE Glossary',
  ISO3630: 'ISO 3630-1',
  KUTTLER: 'Kuttler 1955',
  RUBBERDAM: 'Cohen / Grossman',
};
