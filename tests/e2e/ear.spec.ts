import { test, expect, type Page } from '@playwright/test';
import { storageKey } from '../../src/ear/settings';
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const choose = (page: Page, name: string) => button(page, name).click();
const session = (page: Page) =>
  page.evaluate(() => localStorage.getItem('chordscape.session.v5'));
const preferences = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), storageKey);
const options = (page: Page) => page.locator('.ear-settings summary').click();
const answers = (page: Page) => page.locator('.ear-answers button');

declare global {
  interface Window {
    earLevel: number;
    earSources: AudioBufferSourceNode[];
  }
}
async function monitor(page: Page) {
  // Observe the real output analyser and scheduled sources without adding
  // a meter or note metadata to the blind practice UI.
  await page.addInitScript(() => {
    window.earLevel = 0;
    window.earSources = [];
    const read = AnalyserNode.prototype.getFloatTimeDomainData;
    AnalyserNode.prototype.getFloatTimeDomainData = function (data) {
      read.call(this, data);
      window.earLevel = data.reduce(
        (peak, n) => Math.max(peak, Math.abs(n)),
        0,
      );
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.duration > 0.1) {
        window.earSources.push(this);
        this.addEventListener('ended', () => {
          window.earSources = window.earSources.filter((n) => n !== this);
        });
      }
      start.apply(this, args);
    };
  });
}
const sounding = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => window.earLevel))
    .toBeGreaterThan(0.001);
const silent = async (page: Page) => {
  await expect
    .poll(() => page.evaluate(() => window.earSources.length))
    .toBe(0);
  await expect
    .poll(() => page.evaluate(() => window.earLevel))
    .toBeLessThan(0.0001);
};

test('blind identification, replay, frozen judgement, shortcuts and independent session', async ({
  page,
}) => {
  await page.goto('./');
  await choose(page, 'C I');
  await expect(page.locator('.timeline li')).toHaveCount(1);
  await expect
    .poll(async () => JSON.parse((await session(page)) ?? '{}').events?.length)
    .toBe(1);
  const before = await session(page);
  await choose(page, '音感');
  await expect(page.locator('.scene-nav button')).toHaveCount(6);
  await choose(page, '開始');
  const pre = await page.locator('.ear-status').innerText();
  await expect(
    page.locator(
      '.keyboard,.transport,meter,.ear-review,.ear-answers [aria-pressed],.ear-answers [data-result]',
    ),
  ).toHaveCount(0);
  await page.keyboard.press('Space');
  await expect(page.locator('.ear-status')).toHaveText(pre.replace(/\n/g, ''));
  await choose(page, '完全5度');
  const result = await page.locator('.ear-status strong').innerText();
  expect(result).toMatch(/^(✓ 正解|✕ 不正解)/);
  await expect(page.locator('.ear-info')).toContainText(
    'あなたの回答 · 完全5度',
  );
  await choose(page, '交互に聴く');
  await answers(page).last().click();
  await expect(page.locator('.ear-status strong')).toHaveText(result);
  await expect(page.locator('.ear-info')).toContainText(
    'あなたの回答 · 完全5度',
  );
  await page.keyboard.press('Enter');
  await expect(page.locator('.keyboard')).toHaveCount(0);
  await choose(page, '正解を見る');
  await expect(page.locator('.ear-info')).not.toContainText('あなたの回答');
  await choose(page, '次の問題');
  await options(page);
  await page.getByLabel('プリセット').selectOption('thirds');
  await page
    .getByRole('group', { name: '出題範囲' })
    .getByRole('button', { name: '短3度' })
    .click();
  await expect(button(page, '開始')).toBeDisabled();
  await expect(page.locator('.ear-status')).toContainText('2つ以上');
  await options(page);
  await choose(page, '想起');
  const stored = await preferences(page);
  await choose(page, '開始');
  await expect(page.locator('.ear-status strong')).toHaveText('長3度');
  await expect(page.locator('.ear-work')).not.toContainText('E4');
  await expect(page.locator('.keyboard,.ear-answers')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('.ear-info')).toContainText('E4');
  expect(await preferences(page)).toBe(stored);
  expect(await session(page)).toBe(before);
  await choose(page, 'ホーム');
  await expect(page.getByTestId('chord-symbol')).toHaveText('C');
  await expect(page.locator('.timeline li')).toHaveCount(1);
  await choose(page, '元に戻す');
  await expect(page.locator('.timeline li')).toHaveCount(0);
  await choose(page, '音感');
  await page.reload();
  await expect(button(page, '想起')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ear-review')).toHaveCount(0);
  await choose(page, '学習');
  await expect(answers(page)).toHaveCount(1);
  await choose(page, '長3度');
  await expect(page.locator('.ear-caption')).toContainText('C4 → E4');
});

test('degree cue, rapid replay, question change, arpeggio and leaving cancel scheduled sources', async ({
  page,
}) => {
  await monitor(page);
  const samples: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('samples/salamander/')) samples.push(r.url());
  });
  await page.goto('./#ear');
  await choose(page, '音階');
  await choose(page, '開始');
  await sounding(page);
  expect(await page.evaluate(() => window.earSources.length)).toBeGreaterThan(
    4,
  );
  await choose(page, '問題を再生');
  await choose(page, '問題を再生');
  await expect
    .poll(() => page.evaluate(() => window.earSources.length))
    .toBe(1);
  await choose(page, 'カデンツ');
  await sounding(page);
  await choose(page, '■ 停止');
  await silent(page);
  await answers(page).first().click();
  await choose(page, '主音への解決例');
  await choose(page, '次の問題');
  await sounding(page);
  await choose(page, 'コード');
  await silent(page);
  await choose(page, '開始');
  await sounding(page);
  await expect(page.locator('.ear-status')).toContainText('根音 C');
  await answers(page).first().click();
  await choose(page, '正解のアルペジオ');
  await sounding(page);
  await choose(page, '■ 停止');
  await silent(page);
  await choose(page, '回答のアルペジオ');
  await sounding(page);
  await choose(page, 'ホーム');
  await silent(page);
  expect(samples).toHaveLength(17);
});

test('training changes invalidate the pending piano request', async ({
  page,
}) => {
  await monitor(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/samples/salamander/*.mp3', async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto('./#ear');
    await choose(page, '開始');
    await expect(page.locator('.ear-status')).toContainText('読み込み中');
    await choose(page, '音階');
    release();
    await expect(page.locator('.ear-status')).not.toContainText('読み込み中');
    await page.waitForTimeout(180);
    await silent(page);
  } finally {
    release();
  }
});

test('all exercises in English, compact controls, comparisons and keyboard at 360px', async ({
  page,
}, info) => {
  await page.setViewportSize(
    info.project.name === 'mobile'
      ? { width: 360, height: 780 }
      : { width: 1280, height: 800 },
  );
  await page.goto('./#ear');
  await page.locator('.header-language select').selectOption('en');
  await expect(page.locator('h1')).toHaveText('Ear Training');
  const fit = async () => {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      await page
        .locator('.ear button:visible,.scene-nav button')
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (n) =>
                n.scrollWidth > n.clientWidth + 1 ||
                n.scrollHeight > n.clientHeight + 1,
            )
            .map((n) => n.textContent),
        ),
    ).toEqual([]);
  };
  for (const [kind, preset, count] of [
    ['Interval', 'allIntervals', 12],
    ['Scale Degree', 'chromatic', 12],
    ['Chord Quality', 'all', 33],
  ] as const) {
    await choose(page, kind);
    await options(page);
    await page.getByLabel('Preset').selectOption(preset);
    await fit();
    await options(page);
    await choose(page, 'Learn');
    await expect(answers(page)).toHaveCount(count);
    await answers(page).last().click();
    await expect(page.locator('.keyboard')).toBeVisible();
    await fit();
    await page
      .locator('.ear-switch')
      .last()
      .getByRole('button', { name: 'Generate' })
      .click();
    await choose(page, 'Start');
    await expect(
      page.locator('.keyboard,.ear-review,.ear-answers'),
    ).toHaveCount(0);
    await choose(page, 'Hear answer');
    await expect(page.locator('.ear-review')).toBeVisible();
    await fit();
    await choose(page, 'Identify');
    await choose(page, 'Start');
    await expect(page.locator('.keyboard,.ear-review')).toHaveCount(0);
    await answers(page).first().click();
    await choose(page, 'Alternate');
    await fit();
    await choose(page, 'Next question');
    await expect(answers(page).first()).toBeInViewport();
  }
  await page.screenshot({ path: info.outputPath('ear-training.png') });
});

test('inverted chord questions cue the root and Learn holds it until redraw', async ({
  page,
}) => {
  await monitor(page);
  await page.goto('./#ear');
  await choose(page, 'コード');
  await options(page);
  await page.getByLabel('プリセット').selectOption('commonSevenths');
  await page.getByLabel('転回形も含める').check();
  await options(page);
  await choose(page, '開始');
  await sounding(page);
  await expect(page.locator('.ear-status')).toContainText('根音 C');
  // The first cue and all four chord tones are scheduled at once.
  await expect
    .poll(() => page.evaluate(() => window.earSources.length))
    .toBe(5);
  await choose(page, '問題を再生');
  await choose(page, '正解を見る');
  await expect(page.locator('.ear-info')).toContainText('最低音');
  await expect(page.locator('.ear-tones b')).toHaveCount(4);
  await choose(page, '学習');
  await choose(page, 'M7');
  await expect(page.locator('.ear-tones b')).toHaveText(['C', 'E', 'G', 'B']);
  await choose(page, '7');
  await expect(page.locator('.ear-tones b')).toHaveText(['C', 'E', 'G', 'B♭']);
  await choose(page, '根音 · 再抽選');
  const ref = await page.locator('.ear-status small').innerText();
  expect(ref).not.toBe('根音 C');
  await choose(page, 'M7');
  await expect(page.locator('.ear-status small')).toHaveText(ref);
});
