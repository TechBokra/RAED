import type { LegalBlock } from '@/lib/legal/types';

const BULLET = '• ';

/**
 * كتل الوثيقة القانونية ⇄ نص خلية: فقرة في كل سطر، وعنصر القائمة النقطية في سطر يبدأ بـ «• ».
 * قائمتان متتاليتان تُدمجان في قائمة واحدة عند القراءة، فلا توجد في الوثائق قائمتان متجاورتان (يتحقق منه الاختبار).
 */
export function blocksToText(blocks: readonly LegalBlock[]): string {
  return blocks
    .flatMap((b) => (typeof b === 'string' ? [b] : b.map((item) => `${BULLET}${item}`)))
    .join('\n');
}

export function textToBlocks(text: string): LegalBlock[] {
  const out: LegalBlock[] = [];
  let list: string[] | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line === '') continue;
    if (line.startsWith('•') || line.startsWith('- ')) {
      const item = line.replace(/^(•|-)\s*/, '').trim();
      if (item === '') continue;
      if (!list) {
        list = [];
        out.push(list);
      }
      list.push(item);
    } else {
      list = null;
      out.push(line);
    }
  }
  return out;
}
