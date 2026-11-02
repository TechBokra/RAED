import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'node_modules/**', 'coverage/**', 'next-env.d.ts']),
  {
    rules: {
      // قاعدة AI-BRIEF 2.3: لا as any ولا إسكات للأنواع.
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
]);
