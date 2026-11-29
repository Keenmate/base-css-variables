import { test, expect, type Page } from '@playwright/test';

/**
 * Contrast limits: --base-focused-outline-color (3:1) and --base-primary-text-color (4.5:1)
 * stay readable for any primary, in light and dark mode. Measured on examples-contrast.html:
 * CO01 for the problem presets, CO02 for a 72-primary sweep. The formulas are relative-color
 * maths (OKLCH, sRGB clip, linear-sRGB luminance), so this runs in all three engines.
 */

const PAGE = '/examples-contrast.html';
const PRESETS = ['#3b82f6', '#1e3a8a', '#172554', '#0000ff', '#581c87', '#facc15', '#67e8f9', '#a3e635'];

type Ratios = { ringMain: number; ringHover: number; textMain: number; textTint: number };

async function open(page: Page): Promise<void> {
  await page.goto(PAGE);
  await page.waitForFunction(() => (window as any).__demo?.ready === true);
}

const measure = (page: Page, color: string) =>
  page.evaluate((c) => {
    const d = (window as any).__demo;
    d.apply(c);
    return JSON.parse(JSON.stringify(d.results)) as Record<string, Ratios>;
  }, color);

test('the focus ring reaches 3:1 and primary text 4.5:1 for every preset, light and dark', async ({ page }) => {
  await open(page);
  for (const color of PRESETS) {
    const r = await measure(page, color);
    for (const mode of ['light', 'dark']) {
      const now = r[`${mode}-now`];
      expect.soft(now.ringMain, `${color} ${mode} ring on the surface`).toBeGreaterThanOrEqual(3);
      expect.soft(now.ringHover, `${color} ${mode} ring on a hovered row`).toBeGreaterThanOrEqual(3);
      expect.soft(now.textMain, `${color} ${mode} text on the surface`).toBeGreaterThanOrEqual(4.5);
      expect.soft(now.textTint, `${color} ${mode} text on the selected tint`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test('the demo shows the problem: navy in dark mode failed before', async ({ page }) => {
  await open(page);
  const r = await measure(page, '#1e3a8a');
  expect(r['dark-before'].ringMain).toBeLessThan(3);
  expect(r['dark-before'].textMain).toBeLessThan(4.5);
});

test('a primary that already passes is unchanged (default blue, light mode)', async ({ page }) => {
  await open(page);
  const rgb = await page.evaluate(() => {
    (window as any).__demo.apply('#3b82f6');
    const el = document.querySelector('[data-mode="light"] .is-now') as HTMLElement;
    const probe = document.createElement('i');
    probe.style.color = 'color(from var(--base-focused-outline-color) srgb r g b)';
    el.append(probe);
    const m = getComputedStyle(probe).color.match(/-?[\d.]+(e-?\d+)?/g)!.map(Number);
    probe.remove();
    return m.slice(0, 3).map((v) => Math.round(v * 255) + 0);
  });
  expect(rgb).toEqual([59, 130, 246]);
});

test('CO02 form: Tab skips disabled controls, every focus indicator is the contract focus color', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit tabs to text fields only (Safari without Full Keyboard Access)');
  await open(page);
  await page.selectOption('#co-form-primary', '#1e3a8a');
  const form = page.locator('#co-form-stage [data-mode="dark"] .is-now form');
  const expected = await form.evaluate((f) => {
    const p = document.createElement('i');
    p.style.color = 'var(--base-focused-outline-color)';
    f.append(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  });
  // Fields: border; checkbox / radio / button / link: outline. (Read after the kit's border transition.)
  const indicator = () => page.evaluate(() => {
    const e = document.activeElement as HTMLElement;
    const cs = getComputedStyle(e);
    const field = /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !/checkbox|radio/.test((e as HTMLInputElement).type) && e.getAttribute('aria-invalid') !== 'true';
    // The label's own text (not the nested field's / error's / options' text).
    const label = (e as HTMLInputElement).labels?.[0];
    const own = label && [...label.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    const name = (own ? own.textContent! : e.textContent!).trim();
    return { name, color: field ? cs.borderTopColor : cs.outlineColor };
  });
  await form.locator('input').first().focus();
  const names: string[] = [];
  for (let i = 0; i < 12; i++) {
    await expect.poll(async () => (await indicator()).color).toBe(expected);
    names.push((await indicator()).name);
    await page.keyboard.press('Tab');
  }
  expect(names).toEqual(['Name', 'Email', 'Password', 'Customer ID (read-only)', 'Country', 'Note',
    'Newsletter', 'Product news', 'Monthly', 'Save', 'Cancel', 'Forgot password?']);
});

test('the 72-primary sweep has no failures, light and dark', async ({ page }) => {
  await open(page);
  for (const mode of ['dark', 'light']) {
    const fails = await page.evaluate((m) => {
      const d = (window as any).__demo;
      d.setSweepMode(m);
      return d.results.sweep[m];
    }, mode);
    expect(fails.ringBefore, `${mode}: the sweep includes failing primaries`).toBeGreaterThan(0);
    expect(fails.ringNow, `${mode}: rings under 3:1`).toBe(0);
    expect(fails.textNow, `${mode}: text under 4.5:1`).toBe(0);
  }
});
