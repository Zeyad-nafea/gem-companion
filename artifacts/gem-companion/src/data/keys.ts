/**
 * The four Keys of Life (the team's Meshy ankhs), one in each story room from gem_zones_info.csv.
 * Colours were matched to the room's story; swap `img` to change which ankh sits where.
 */
/** king: whose story the room tells. topic + question: the team's reflection question for that key. */
export type LifeKey = { zone: string; img: string; label: string; king: string; kingAr: string; topic: string; question: string };

export const LIFE_KEYS: LifeKey[] = [
  { zone: 'G07', img: 'keys/ankh-hatshepsut.webp', label: 'Malachite key', king: 'Hatshepsut', kingAr: 'حتشبسوت', topic: 'Imposter syndrome',
    question: 'Do you ever feel you have not really earned your place, and that one day people will find out?' },
  { zone: 'G08', img: 'keys/ankh-akhenaten.webp', label: 'Lapis and white key', king: 'Akhenaten', kingAr: 'اخناتون', topic: 'Black and white thinking',
    question: 'Do you prefer to be a black and white thinker, or to stay in the grey area?' },
  { zone: 'G09', img: 'keys/ankh-ramesses.webp', label: 'Carnelian key', king: 'Ramesses II', kingAr: 'رمسيس التاني', topic: 'Fear of being forgotten',
    question: 'Do you fear being forgotten?' },
  { zone: 'T02', img: 'keys/ankh-tutankhamun.webp', label: 'Lapis and turquoise key', king: 'Tutankhamun', kingAr: 'توت', topic: 'Overcompensating',
    question: 'Do you find yourself working really hard to show something, because you want to be seen in a certain way?' },
];

/** waiting: on this visit's path, still locked. found: unlocked here. sealed: opens on a later visit. */
export type KeyState = 'waiting' | 'found' | 'sealed';
export const keyState = (zone: string, path: string[], visited: string[]): KeyState =>
  !path.includes(zone) ? 'sealed' : visited.includes(zone) ? 'found' : 'waiting';
