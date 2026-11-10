import { challengesKind, missionsKind, sessionsKind } from './kinds/curriculum';
import { badgesKind, phrasesKind, seasonsKind } from './kinds/engagement';
import { pageTextsKind } from './kinds/pagetexts';
import { faqKind, offeringsKind } from './kinds/site';
import type { AnyKind } from './spec';

/** الترتيب هو ترتيب التطبيق: المواسم قبل الشارات، والجلسات قبل ما يتعلق بها. */
export const KINDS: readonly AnyKind[] = [
  sessionsKind,
  challengesKind,
  missionsKind,
  phrasesKind,
  seasonsKind,
  badgesKind,
  faqKind,
  offeringsKind,
  pageTextsKind,
];

export function kindById(id: string): AnyKind | undefined {
  return KINDS.find((k) => k.id === id);
}

export function kindBySheet(name: string): AnyKind | undefined {
  const n = name.trim();
  return KINDS.find((k) => k.sheet === n || k.id === n.toLowerCase());
}
