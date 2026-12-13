import type { SourceId } from '../../../../data/citations';

/** Burs offered for access. Radius = half the head diameter (ISO head size / 10 mm). */
export const BURS: { id: 'round' | 'fissure' | 'endoZ'; label: string; note: string; radius: number; mmPerSecond: number; safeTip: boolean; src: SourceId }[] = [
  { id: 'round', label: 'Round diamond (ISO 010)', note: 'Initial penetration through enamel at the central fossa / cingulum, then "drop" into the chamber.', radius: 0.5, mmPerSecond: 2.2, safeTip: false, src: 'GROSSMAN' },
  { id: 'fissure', label: 'Tapered fissure', note: 'Extend the outline and refine the walls.', radius: 0.5, mmPerSecond: 1.8, safeTip: false, src: 'GROSSMAN' },
  { id: 'endoZ', label: 'Endo-Z (safe-ended)', note: 'Non-cutting tip: unroof and flare the walls without gouging the floor.', radius: 0.6, mmPerSecond: 1.8, safeTip: true, src: 'COHEN' },
];
