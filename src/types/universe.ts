export type WorldKey = 'city' | 'ocean' | 'forest' | 'machines' | 'star';

export type SceneId = 'opening' | WorldKey | 'finale';

export interface RestoredDreamsMap {
  city: boolean;
  ocean: boolean;
  forest: boolean;
  machines: boolean;
  star: boolean;
}

export interface WorldActionCue {
  label: string;
  trigger: () => void;
}

export interface WorldMetadata {
  id: SceneId;
  index: number;
  title: string;
  subtitle: string;
  themeColor: string;
  accentColor: string;
  dreamConcept: string;
  hint: string;
}

export const WORLD_ORDER: WorldKey[] = ['city', 'ocean', 'forest', 'machines', 'star'];

export const WORLD_METADATA: Record<SceneId, WorldMetadata> = {
  opening: {
    id: 'opening',
    index: 0,
    title: 'The Edge of Forgotten Dreams',
    subtitle: 'Prologue',
    themeColor: '#F3C969',
    accentColor: '#9DB4FF',
    dreamConcept: 'Awakening',
    hint: 'Drag to look across the fractured cosmos'
  },
  city: {
    id: 'city',
    index: 1,
    title: 'The City of Frozen Time',
    subtitle: 'World I',
    themeColor: '#F3C969',
    accentColor: '#6BA8FF',
    dreamConcept: 'Time',
    hint: 'Approach the glowing fragment near the bridge, then wind the Clock Tower'
  },
  ocean: {
    id: 'ocean',
    index: 2,
    title: 'The Upside-Down Ocean',
    subtitle: 'World II',
    themeColor: '#5FE4E8',
    accentColor: '#FFD584',
    dreamConcept: 'Wonder',
    hint: 'Touch the glowing memory bubble to enter the sky-sea, then claim the Dream Fragment'
  },
  forest: {
    id: 'forest',
    index: 3,
    title: 'The Forest That Breathes',
    subtitle: 'World III',
    themeColor: '#49E69B',
    accentColor: '#F6E27F',
    dreamConcept: 'Life',
    hint: 'Follow the glowing wisp to the Ancient Tree and channel life into its roots'
  },
  machines: {
    id: 'machines',
    index: 4,
    title: 'The World of Impossible Machines',
    subtitle: 'World IV',
    themeColor: '#E89268',
    accentColor: '#B58DFF',
    dreamConcept: 'Imagination',
    hint: 'Align the astrolabe ring, connect the energy conduits, and ignite the Heart'
  },
  star: {
    id: 'star',
    index: 5,
    title: 'The Last Star',
    subtitle: 'World V',
    themeColor: '#FFE599',
    accentColor: '#A78BFA',
    dreamConcept: 'Belief',
    hint: 'Draw near the last surviving star, then touch its radiant heart'
  },
  finale: {
    id: 'finale',
    index: 6,
    title: 'The Universe Reborn',
    subtitle: 'Grand Finale',
    themeColor: '#F3C969',
    accentColor: '#A78BFA',
    dreamConcept: 'Netraa',
    hint: 'Orbit the reborn celestial planet and open the secret message'
  }
};

export interface UniverseSaveState {
  currentScene: SceneId;
  restoredDreams: RestoredDreamsMap;
  visitedWorlds: SceneId[];
  finaleUnlocked: boolean;
  letterOpened: boolean;
  soundMuted: boolean;
  soundVolume: number;
}

export const DEFAULT_SAVE_STATE: UniverseSaveState = {
  currentScene: 'opening',
  restoredDreams: {
    city: false,
    ocean: false,
    forest: false,
    machines: false,
    star: false
  },
  visitedWorlds: ['opening'],
  finaleUnlocked: false,
  letterOpened: false,
  soundMuted: false,
  soundVolume: 0.72
};

export const SECRET_LETTER_PARAGRAPHS: string[] = [
  'Netraa ma...',
  'Indha universe-ah restore panna nee evlo effort potiyo, un life-la irukkura dreams ellame nijamaaganum-nu naan aasapadren.',
  'Un life-la neraiya beautiful moments varanum.',
  'Nee ninaikkura idathukku poganum.',
  'Unakku pidicha things ellam achieve pannanum.',
  'Sila neram life romba confusing-ah irukkalaam. Sila days nalla irukkaadhu. Aana andha days mattum dhaan un life illa ma.',
  'Unakku innum neraiya beautiful chapters wait pannittu irukku.',
  'Un happiness-ah nee eppovume lose pannidaadha.',
  'Unakku edhu venumnaalum achieve panna mudiyum-nu nambikkai vechikko.',
  'And one more thing...',
  'Indha universe-la evlo stars irundhaalum, enakku nee dhaan romba special.',
  'Unakku eppovume support-ah irukka un annan irukkaan.',
  'Love you ma...',
  'En kutty chellam.',
  'En thangha poovey. 🫂💗'
];
