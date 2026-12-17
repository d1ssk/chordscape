import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { listeningKey } from '../../src/ear/listening';

const click = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();
const open = async (page: Page) => {
  await page.goto('./#ear');
  await click(page, '聞き流しを作成');
  await page.getByLabel('セットの長さ').selectOption('5');
};
const prepare = async (page: Page) => {
  await click(page, 'セットを作る');
  await expect(page.locator('.listen-now')).toBeVisible({ timeout: 30000 });
  await expect
    .poll(() =>
      page.locator('audio').evaluate((a) => (a as HTMLAudioElement).duration),
    )
    .toBe(300);
};
const seek = (page: Page, time: number) =>
  page.locator('audio').evaluate((a, t) => {
    (a as HTMLAudioElement).currentTime = t;
  }, time);
const position = (page: Page) =>
  page.locator('audio').evaluate((a) => (a as HTMLAudioElement).currentTime);

test('identify set hides the answer through the pause, follows native playback and clears on changes', async ({
  page,
}) => {
  await open(page);
  await prepare(page);
  const stage = page.locator('.ear-stage');
  const audio = page.locator('audio');
  await expect(audio).toHaveJSProperty('paused', true);
  await expect(audio).toHaveJSProperty('loop', false);
  await expect(stage).toHaveText('音を聴きましょう');
  await seek(page, 2);
  await expect(stage).toHaveText('考える時間');
  await expect(page.locator('.keyboard .active')).toHaveCount(0);
  expect(
    await page.evaluate(() => navigator.mediaSession.metadata?.title),
  ).toBe('音程 · 聴き取り');
  await seek(page, 4.4);
  await expect(stage).toHaveText(/完全[458]度/);
  await expect(page.locator('.keyboard .active')).toHaveCount(2);
  await click(page, '次の問題');
  await expect(page.locator('.listen-now small').first()).toContainText(
    '問題 2 /',
  );
  await expect(stage).toHaveText('音を聴きましょう');
  await click(page, '前の問題');
  await expect.poll(() => position(page)).toBe(0);
  await click(page, '再生');
  await expect.poll(() => position(page)).toBeGreaterThan(0.05);
  await click(page, '一時停止');
  await expect(audio).toHaveJSProperty('paused', true);
  await page.getByLabel('セットを繰り返す').check();
  await expect(audio).toHaveJSProperty('loop', true);
  await click(page, '再生');
  await click(page, '■ 停止');
  await expect.poll(() => position(page)).toBe(0);
  await click(page, '再生');
  await page.getByLabel('考える時間').selectOption('7');
  await expect(audio).not.toHaveAttribute('src', /.+/);
  await expect(audio).toHaveJSProperty('paused', true);
  await click(page, '想起');
  await expect(page.getByLabel('考える時間')).toHaveValue('4');
  await click(page, '通常の練習に戻る');
  await expect(audio).toHaveCount(0);
  await expect(page.locator('.ear-work')).toBeVisible();
  await page.reload();
  await click(page, '聴き取り');
  await click(page, '聞き流しを作成');
  await expect(page.getByLabel('考える時間')).toHaveValue('7');
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    listeningKey,
  );
  expect(saved.loop).toBe(true);
  expect(saved).not.toHaveProperty('seed');
});

test('recall WAV has audible reference and prompt, four seconds of silence, then the target', async ({
  page,
}) => {
  await open(page);
  await click(page, '想起');
  await page.locator('.ear-settings summary').click();
  await click(page, '完全5度');
  await click(page, '完全8度');
  await page.locator('.ear-settings summary').click();
  await prepare(page);
  await seek(page, 3);
  await expect(page.locator('.ear-stage')).toContainText('完全4度');
  await expect(page.locator('.keyboard .active')).toHaveCount(0);
  const event = page.waitForEvent('download');
  await click(page, '音声を保存（WAV）');
  const wav = readFileSync(await (await event).path());
  const rate = wav.readUInt32LE(24);
  expect(wav.readUInt32LE(40)).toBe(300 * rate * 2);
  expect(wav.subarray(-500).toString()).toContain('VOICEVOX Nemo');
  const audible = (frame: number) =>
    Math.abs(wav.readInt16LE(44 + frame * 2)) > 25;
  const energy = (a: number, b: number) => {
    for (let i = Math.floor(a * rate); i < b * rate; i++)
      if (audible(i)) return true;
    return false;
  };
  expect(energy(0, 0.8)).toBe(true);
  expect(energy(1.17, 3)).toBe(true);
  let before = 3 * rate,
    after = before;
  while (before > 0 && !audible(before)) before--;
  while (after < 9 * rate && !audible(after)) after++;
  expect((after - before) / rate).toBeGreaterThanOrEqual(4);
  expect((after - before) / rate).toBeLessThan(4.6);
  await seek(page, after / rate + 0.1);
  await expect(page.locator('.ear-caption')).toContainText('C4 → F4');
  await click(page, '再生');
  await click(page, '音階');
  await expect(page.locator('audio')).not.toHaveAttribute('src', /.+/);
  expect(await page.evaluate(() => navigator.mediaSession.metadata)).toBeNull();
});

test('degree and chord sets use requested Japanese clips, support cancel and work in narrow English UI', async ({
  page,
}) => {
  test.setTimeout(60000);
  const files: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/speech/ja/'))
      files.push(decodeURIComponent(r.url().split('/').at(-1)!));
  });
  await open(page);
  await click(page, '音階');
  await click(page, '想起');
  await page.locator('.ear-listening summary').click();
  await page.getByLabel('読み上げ方').selectOption('bothNames');
  await prepare(page);
  expect(files.some((f) => f.startsWith('degree-'))).toBe(true);
  expect(files.some((f) => f.startsWith('solfege-'))).toBe(true);
  await click(page, 'コード');
  await click(page, '学習');
  await page.locator('.ear-settings summary').click();
  await page.getByLabel('プリセット').selectOption('altered');
  for (const symbol of ['M7♯5', '7♭5', '7♯5', '7♭9', '7♯9'])
    await click(page, symbol);
  await page.getByLabel('転回形も含める').check();
  await page.locator('.ear-settings summary').click();
  await page.locator('.ear-listening summary').click();
  await page.getByLabel('根音を含めて読み上げる').check();
  await page.route('**/speech/ja/**', async (route) => {
    await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
  await click(page, 'セットを作る');
  await click(page, '作成を中止');
  await expect(page.locator('audio')).not.toHaveAttribute('src', /.+/);
  await page.unroute('**/speech/ja/**');
  await prepare(page);
  expect(files.some((f) => f.startsWith('chord-C-p0-7(♭9,♯5)'))).toBe(true);
  expect(files.some((f) => f.startsWith('inversion'))).toBe(true);
  await page.setViewportSize({ width: 320, height: 750 });
  await page.locator('.header-language select').selectOption('en');
  await expect(
    page.getByRole('button', { name: 'Previous question' }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test('synth sets recover from a missing prompt without loading piano samples or starting automatically', async ({
  page,
}) => {
  await page.goto('./#settings');
  await page.getByLabel('音色', { exact: true }).selectOption('soft');
  await click(page, '音感');
  await click(page, '聞き流しを作成');
  await page.getByLabel('セットの長さ').selectOption('5');
  await expect(page.locator('.ear-listening')).toContainText('Soft synth');
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.route('**/speech/ja/**', (route) => route.abort());
  await click(page, 'セットを作る');
  await expect(page.getByRole('alert')).toContainText(
    '音声を作成・再生できませんでした',
  );
  await expect(page.locator('audio')).not.toHaveAttribute('src', /.+/);
  await page.unroute('**/speech/ja/**');
  await prepare(page);
  const a = page.locator('audio');
  const url = await a.getAttribute('src');
  await click(page, '再生');
  await click(page, '新しい並びで作り直す');
  await expect(page.locator('.listen-now')).toBeVisible({ timeout: 30000 });
  expect(await a.getAttribute('src')).not.toBe(url);
  await expect(a).toHaveJSProperty('paused', true);
  expect(
    requests.filter((url) => url.includes('/samples/salamander/')),
  ).toHaveLength(0);
});
