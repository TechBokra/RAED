import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ enabled: false, fail: false }));
vi.mock('next/headers', () => ({
  draftMode: async () => {
    if (state.fail) throw new Error('outside request');
    return { isEnabled: state.enabled };
  },
}));
vi.mock('@/actions/admin-site-texts', () => ({ exitSitePreviewAction: async () => {} }));

import { PreviewBanner } from './PreviewBanner';

const render = async () => renderToStaticMarkup(await PreviewBanner());

describe('PreviewBanner', () => {
  beforeEach(() => {
    state.enabled = false;
    state.fail = false;
  });

  it('لا يظهر خارج وضع المعاينة', async () => {
    expect(await render()).toBe('');
  });

  it('يظهر أثناء المعاينة مع زر الإنهاء', async () => {
    state.enabled = true;
    const html = await render();
    expect(html).toContain('وضع معاينة نصوص الموقع');
    expect(html).toContain('إنهاء المعاينة');
  });

  it('خارج سياق الطلب يخفي نفسه بدل أن يكسر الصفحة', async () => {
    state.fail = true;
    expect(await render()).toBe('');
  });
});
