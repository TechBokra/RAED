import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import simpleImportSort from 'eslint-plugin-simple-import-sort';

// القواعد هنا مرجعها docs/engineering-standards.md (القسمان 3 و16).
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'node_modules/**', 'coverage/**', 'next-env.d.ts']),
  {
    plugins: { 'simple-import-sort': simpleImportSort },
    rules: {
      // ترتيب الاستيراد آلي وثابت (يمنع ضجيج الـdiff والخلاف على الترتيب)
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      // كود غير مستخدم = خطأ (لا تراكم تحذيرات). البادئة _ للمعاملات المقصود تجاهلها.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      // 3) لا any ولا إسكات للأنواع بلا سبب
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-expect-error': 'allow-with-description',
          'ts-ignore': true,
          minimumDescriptionLength: 10,
        },
      ],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-non-null-assertion': 'error',
      // نمط عام
      eqeqeq: ['error', 'always'],
      // كل التسجيل عبر @/lib/log (سطر JSON منظّم)؛ console مسموح في ذلك الملف وحده
      'no-console': 'error',
    },
  },
  {
    // 2) الصفحات والمكوّنات لا تستدعي Supabase مباشرة: تمرّ بـdata/ أو actions/
    files: ['src/app/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*', '@/lib/supabase', '@/lib/supabase/*'],
              message:
                'الصفحات والمكوّنات لا تستورد Supabase مباشرة. استعمل data/ أو actions/ (docs/engineering-standards.md §2).',
            },
          ],
        },
      ],
    },
  },
  {
    // وعد بلا انتظار = خطأ يضيع بصمت (إجراء لم يكتمل، تسجيل لم يُكتب). المقصود تركه يُكتب `void`.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },
  {
    files: ['**/*.test.ts', 'tests/**/*.ts', 'src/lib/log.ts', 'scripts/**/*.mjs'],
    rules: { 'no-console': 'off' },
  },
]);
