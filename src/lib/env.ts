import { z } from 'zod';

/**
 * قراءة متغيرات البيئة والتحقق منها في مكان واحد.
 *
 * - لا نرمي عند الاستيراد: غياب المتغيرات يجب ألا يُسقط الصفحات العامة؛ المستدعي يتلقى null
 *   فيعرض حالة صادقة (AI-BRIEF 2.1).
 * - `NEXT_PUBLIC_*` يُدمجها Next في المتصفح عند البناء **فقط إذا كُتبت حرفيًا**
 *   (`process.env.NEXT_PUBLIC_X`)، لذلك تُقرأ حرفيًا في `readPublicEnv` ولا تُمرَّر `process.env` ككائن.
 * - المفاتيح السرية (service_role…) لا تُقرأ إلا في `readServerEnv` ومن كود خادم.
 */

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url().refine((u) => u.startsWith('https://'), 'يجب أن يبدأ بـhttps'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().min(20),
});

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().min(20),
});

export type PublicEnv = z.infer<typeof publicSchema>;
export type ServerEnv = z.infer<typeof serverSchema>;

export function parsePublicEnv(raw: Record<string, string | undefined>): PublicEnv | null {
  const parsed = publicSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv | null {
  const parsed = serverSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function readPublicEnv(): PublicEnv | null {
  return parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}

export function readServerEnv(): ServerEnv | null {
  return parseServerEnv({ SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY });
}
