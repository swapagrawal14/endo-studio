/**
 * Case scenarios for the Case step. Diagnostic terms follow the AAE consensus terminology
 * (used in Cohen 12e and Grossman 14e). Each scenario fits any tooth; the tooth name is filled in.
 */
import type { ApicalDiagnosis, PulpDiagnosis, ToothSpec } from '../core/types';
import type { SourceId } from './citations';

export interface Scenario {
  id: string;
  title: string;
  anteriorOnly?: boolean;
  history: (toothName: string) => { complaint: string; hpi: string; tests: { label: string; value: string }[] };
  iopa: { lesionMm: number; deepCaries: boolean; restoration: 'none' | 'amalgam' | 'composite'; pdlWidening: boolean; fracture?: boolean };
  answer: { pulp: PulpDiagnosis; apical: ApicalDiagnosis };
  teaching: string;
  src: SourceId;
}

export const PULP_LABELS: Record<PulpDiagnosis, string> = {
  normal: 'Normal pulp',
  reversiblePulpitis: 'Reversible pulpitis',
  symptomaticIrreversiblePulpitis: 'Symptomatic irreversible pulpitis',
  asymptomaticIrreversiblePulpitis: 'Asymptomatic irreversible pulpitis',
  pulpNecrosis: 'Pulp necrosis',
  previouslyTreated: 'Previously treated',
};
export const APICAL_LABELS: Record<ApicalDiagnosis, string> = {
  normalApical: 'Normal apical tissues',
  symptomaticApicalPeriodontitis: 'Symptomatic apical periodontitis',
  asymptomaticApicalPeriodontitis: 'Asymptomatic apical periodontitis',
  acuteApicalAbscess: 'Acute apical abscess',
  chronicApicalAbscess: 'Chronic apical abscess',
};

export const SCENARIOS: Scenario[] = [
  {
    id: 'sip',
    title: 'Night pain after cold',
    history: (t) => ({
      complaint: `Severe pain in the ${t} for 3 days, keeps me up at night.`,
      hpi: 'Pain started with cold drinks and now lingers for minutes after the stimulus is removed. Spontaneous throbbing at night, relieved briefly by analgesics.',
      tests: [
        { label: 'Cold test', value: 'Sharp, lingering > 30 s' },
        { label: 'EPT', value: 'Responds' },
        { label: 'Percussion', value: 'Not tender' },
        { label: 'Palpation', value: 'Normal' },
        { label: 'Probing', value: '≤ 3 mm all round' },
      ],
    }),
    iopa: { lesionMm: 0, deepCaries: true, restoration: 'none', pdlWidening: false },
    answer: { pulp: 'symptomaticIrreversiblePulpitis', apical: 'normalApical' },
    teaching: 'Lingering pain to cold and spontaneous pain = symptomatic irreversible pulpitis. Percussion and palpation are normal and the PDL space is intact, so the apical tissues are normal.',
    src: 'AAE',
  },
  {
    id: 'sap',
    title: 'Tender to bite, no response to cold',
    history: (t) => ({
      complaint: `The ${t} hurts when I bite.`,
      hpi: 'Had a deep filling 2 years ago. Some sensitivity then, now no reaction to cold but biting is painful for a week.',
      tests: [
        { label: 'Cold test', value: 'No response' },
        { label: 'EPT', value: 'No response' },
        { label: 'Percussion', value: 'Tender' },
        { label: 'Bite test', value: 'Painful' },
        { label: 'Palpation', value: 'Normal, no swelling' },
      ],
    }),
    iopa: { lesionMm: 0, deepCaries: false, restoration: 'amalgam', pdlWidening: true },
    answer: { pulp: 'pulpNecrosis', apical: 'symptomaticApicalPeriodontitis' },
    teaching: 'No response to cold or EPT = pulp necrosis. Pain on biting/percussion with a widened PDL space = symptomatic apical periodontitis.',
    src: 'AAE',
  },
  {
    id: 'aap',
    title: 'Found on a routine radiograph',
    history: (t) => ({
      complaint: 'No complaints. Came for a check-up.',
      hpi: `A large old restoration on the ${t}. Patient remembers a toothache years ago that settled by itself.`,
      tests: [
        { label: 'Cold test', value: 'No response' },
        { label: 'EPT', value: 'No response' },
        { label: 'Percussion', value: 'Not tender' },
        { label: 'Palpation', value: 'Normal' },
        { label: 'Sinus tract', value: 'None' },
      ],
    }),
    iopa: { lesionMm: 4, deepCaries: false, restoration: 'amalgam', pdlWidening: true },
    answer: { pulp: 'pulpNecrosis', apical: 'asymptomaticApicalPeriodontitis' },
    teaching: 'A non-responsive pulp with a periapical radiolucency and no symptoms = pulp necrosis with asymptomatic apical periodontitis.',
    src: 'AAE',
  },
  {
    id: 'caa',
    title: 'Pimple on the gum',
    history: (t) => ({
      complaint: `A small "pimple" on the gum near the ${t} that comes and goes.`,
      hpi: 'No pain. The tooth was hit while playing cricket several years ago and has slowly turned greyish.',
      tests: [
        { label: 'Cold test', value: 'No response' },
        { label: 'EPT', value: 'No response' },
        { label: 'Percussion', value: 'Not tender' },
        { label: 'Sinus tract', value: 'Present, traced with GP to the apex' },
        { label: 'Colour', value: 'Grey discolouration' },
      ],
    }),
    iopa: { lesionMm: 5, deepCaries: false, restoration: 'none', pdlWidening: true },
    answer: { pulp: 'pulpNecrosis', apical: 'chronicApicalAbscess' },
    teaching: 'Gradual onset, little or no discomfort and an intermittent sinus tract that traces to the apex = chronic apical abscess on a necrotic pulp.',
    src: 'AAE',
  },
  {
    id: 'aip',
    title: 'Deep caries, no symptoms',
    history: (t) => ({
      complaint: `Food gets stuck in a hole in the ${t}.`,
      hpi: 'No pain at all. Caries removal is expected to expose the pulp.',
      tests: [
        { label: 'Cold test', value: 'Normal, brief response' },
        { label: 'EPT', value: 'Responds' },
        { label: 'Percussion', value: 'Not tender' },
        { label: 'Radiograph', value: 'Caries approaching the pulp' },
      ],
    }),
    iopa: { lesionMm: 0, deepCaries: true, restoration: 'none', pdlWidening: false },
    answer: { pulp: 'asymptomaticIrreversiblePulpitis', apical: 'normalApical' },
    teaching: 'No symptoms, normal tests, but caries that will expose the pulp on removal = asymptomatic irreversible pulpitis (AAE).',
    src: 'AAE',
  },
];

export function defaultScenarioFor(t: ToothSpec): Scenario {
  return t.isAnterior ? SCENARIOS.find((s) => s.id === 'caa')! : SCENARIOS[0];
}
export function getScenario(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
}
