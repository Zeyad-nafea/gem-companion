export type TombId = 'gold' | 'limestone' | 'black' | 'green';
export type Headwear = 'nemes' | 'vulture' | 'khepresh' | 'hedjet' | 'skullcap' | 'wig' | 'longwig' | 'jackal' | 'ibis' | 'lotus';

export interface Guide {
  id: string;
  name: string;
  title: string;
  tomb: TombId;
  personality: string;
  promise: string;
  greeting: string;
  skin: string;
  headwear: Headwear;
  hwA: string;
  hwB: string;
  robe: string;
  beard?: boolean;
  /** GLB file in public/models */
  model: string;
  /** height in scene units */
  height: number;
}

export interface Tomb {
  id: TombId;
  name: string;
  house: string;
  glow: string;
  stone: string;
  deep: string;
  tease: string;
}

export const TOMBS: Record<TombId, Tomb> = {
  gold: { id: 'gold', name: 'The Gold Tomb', house: 'House of Gold', glow: '#F5B942', stone: '#C99A55', deep: '#2B1708', tease: 'Something gilded stirs beneath the lid.' },
  limestone: { id: 'limestone', name: 'The Limestone Tomb', house: 'House of Limestone', glow: '#F1E2BF', stone: '#BFAE8E', deep: '#241D14', tease: 'Measured footsteps echo from inside the stone.' },
  black: { id: 'black', name: 'The Obsidian Tomb', house: 'House of Obsidian', glow: '#E7CF8E', stone: '#4A443F', deep: '#0F0D0C', tease: 'A single eye of light opens in the dark.' },
  green: { id: 'green', name: 'The Malachite Tomb', house: 'House of Malachite', glow: '#62C79B', stone: '#5E8F78', deep: '#0F2119', tease: 'The scent of river lotus drifts through the seam.' },
};

// Two avatars for now (3D models in public/models). The team will add more later.
export const GUIDES: Guide[] = [
  { id: 'tutankhamun', name: 'Tutankhamun', title: 'The Boy King', tomb: 'gold', model: 'tutankhamun.glb', height: 1.05, personality: 'Bright, a little cheeky, and proud of every bead in his collar.', promise: 'I will walk you straight to my golden treasures and tell you what Carter never knew.', greeting: 'You came back! My galleries are waiting.', skin: '#B9784A', headwear: 'nemes', hwA: '#E3A72F', hwB: '#1F478C', robe: '#F4EBDD', beard: true },
  { id: 'nefertari', name: 'Nefertari', title: 'For Whom the Sun Shines', tomb: 'green', model: 'nefertari.glb', height: 1.2, personality: 'Warm, poetic and gently precise.', promise: 'I will slow you down at the pieces that were made with love.', greeting: 'Come, the light is kindest in the morning galleries.', skin: '#B57A4F', headwear: 'vulture', hwA: '#E3A72F', hwB: '#1F2E5C', robe: '#F7EEDF' },
];

export const DEFAULT_GUIDE_ID = 'tutankhamun';

export function getGuide(id: string | null | undefined): Guide {
  return GUIDES.find((g) => g.id === id) ?? GUIDES[0];
}
