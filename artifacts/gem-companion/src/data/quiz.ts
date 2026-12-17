import type { TombId } from './guides';

export interface QuizOption { label: string; detail?: string; tomb: TombId; }
export interface QuizQuestion { id: string; prompt: string; scene: string; options: QuizOption[]; }

/** Personalization questions, worded by the team (Dec 2026). Each answer leans toward one tomb, and each tomb
 *  stands for a way of seeing the museum (gold = treasures, limestone = royal timeline, obsidian = stories and beliefs,
 *  malachite = everyday life). The score is never shown. */
export const QUIZ: QuizQuestion[] = [
  {
    id: "art", prompt: "Would you rather look at expensive art, or at scenes of everyday people in Egypt?", scene: "What you look at",
    options: [
      { label: "Expensive art", detail: "Temples, golden pieces and royal treasures.", tomb: 'gold' },
      { label: "Everyday people", detail: "How they traded, cooked and farmed the land.", tomb: 'green' },
    ],
  },
  {
    id: "pace", prompt: "Would you rather go quickly through the entire museum, or stop at one place?", scene: "Your pace",
    options: [
      { label: "Quickly through everything", detail: "See the whole museum and its highlights.", tomb: 'gold' },
      { label: "Stop at one place", detail: "Take my time where something catches me.", tomb: 'green' },
    ],
  },
  {
    id: "timeline", prompt: "Would you like to see the pieces in order of their timeline?", scene: "How you move",
    options: [
      { label: "Yes, in order through time", detail: "From the earliest kings to the Romans.", tomb: 'limestone' },
      { label: "No, by what interests me", detail: "Follow themes and ideas, not dates.", tomb: 'black' },
    ],
  },
  {
    id: "story", prompt: "Would you rather follow stories or treasures?", scene: "Stories or treasures",
    options: [
      { label: "Treasures", detail: "The most precious objects in the museum.", tomb: 'gold' },
      { label: "Stories", detail: "The people and events behind the objects.", tomb: 'black' },
    ],
  },
  {
    id: "royal", prompt: "Would you rather learn how a royal family rose and fell, or what people believed at the time?", scene: "What you learn",
    options: [
      { label: "The rise and fall of a royal family", detail: "Kings, queens, power and succession.", tomb: 'limestone' },
      { label: "Their beliefs", detail: "Gods, the afterlife and everyday faith.", tomb: 'black' },
    ],
  },
];

const ORDER: TombId[] = ['gold', 'limestone', 'black', 'green'];

export function leadingTomb(answers: (number | null)[]): TombId | null {
  const counts: Record<TombId, number> = { gold: 0, limestone: 0, black: 0, green: 0 };
  let any = false;
  answers.forEach((a, i) => {
    if (a == null || !QUIZ[i]?.options[a]) return;
    any = true;
    counts[QUIZ[i].options[a].tomb] += 1;
  });
  if (!any) return null;
  // ties broken by most recent answer's tomb, then by ORDER
  const max = Math.max(...ORDER.map((t) => counts[t]));
  const tied = ORDER.filter((t) => counts[t] === max);
  for (let i = answers.length - 1; i >= 0; i--) {
    const a = answers[i];
    if (a != null && QUIZ[i]?.options[a] && tied.includes(QUIZ[i].options[a].tomb)) return QUIZ[i].options[a].tomb;
  }
  return tied[0];
}

export function matchGuide(answers: (number | null)[]): string {
  const tomb = leadingTomb(answers) ?? 'gold';
  // gold & limestone lean toward the Boy King, obsidian & malachite toward Nefertari
  return tomb === 'gold' || tomb === 'limestone' ? 'tutankhamun' : 'nefertari';
}
