import { expect, test, type Page } from '@playwright/test';

const standingPose = {
  version: 1,
  torso: { x: 400, y: 350, rotation: 0 },
  joints: {
    neck: 0,
    waist: 0,
    leftShoulder: 0.25,
    leftElbow: 0,
    rightShoulder: -0.25,
    rightElbow: 0,
    leftHip: 0,
    leftKnee: 0,
    rightHip: 0,
    rightKnee: 0,
  },
  bendHints: {
    leftArm: 1,
    rightArm: -1,
    leftLeg: 1,
    rightLeg: -1,
  },
} as const;

async function drawStroke(
  page: Page,
  box: { x: number; y: number; width: number; height: number },
  points: readonly { x: number; y: number }[],
) {
  const screenPoint = (point: { x: number; y: number }) => ({
    x: box.x + (point.x / 360) * box.width,
    y: box.y + (point.y / 420) * box.height,
  });
  const first = screenPoint(points[0]);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const point of points.slice(1)) {
    const screen = screenPoint(point);
    await page.mouse.move(screen.x, screen.y, { steps: 2 });
  }
  await page.mouse.up();
}

test('supports keyboard editing, history save, reset, and optional tutorial', async ({
  page,
}) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: 'Pose Canvas' }),
  ).toBeVisible();
  await expect(
    page.getByText('Codex Companion未接続', { exact: false }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: '記録しない' }).click();

  const torsoHandle = page.locator('[data-handle="torso"]');
  await torsoHandle.focus();
  await torsoHandle.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();

  await page.getByRole('button', { name: '履歴に保存' }).click();
  await expect(page.getByText('姿勢 1')).toBeVisible();

  await page.getByRole('button', { name: 'チュートリアル' }).click();
  await expect(
    page.getByRole('dialog', { name: '操作チュートリアル' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'スキップ' }).click();

  await torsoHandle.focus();
  await torsoHandle.press('ArrowRight');
  await page.getByRole('button', { name: '姿勢をリセット' }).click();
  await expect(
    page.getByRole('dialog', { name: '姿勢をリセットしますか？' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'キャンセル' }).click();
});

test('previews three fake Companion candidates and applies only on demand', async ({
  page,
}) => {
  await page.route('http://127.0.0.1:4317/health', async (route) => {
    await route.fulfill({
      json: {
        connected: true,
        codexAvailable: true,
        version: 'fake-e2e',
        message: 'ready',
      },
    });
  });
  await page.route(
    'http://127.0.0.1:4317/api/pose-candidates',
    async (route) => {
      const request = route.request().postDataJSON() as { requestId: string };
      await route.fulfill({
        json: {
          requestId: request.requestId,
          generatedAt: new Date().toISOString(),
          candidates: [0, 1, 2].map((index) => ({
            id: `fake-${index}`,
            source: 'llm',
            label: `走行案 ${index + 1}`,
            description: 'fake Companionの候補',
            pose: {
              ...standingPose,
              torso: {
                ...standingPose.torso,
                rotation: index * 0.08,
              },
            },
            changedParts: ['wholeBody'],
            warnings: [],
          })),
        },
      });
    },
  );

  await page.goto('/');
  await expect(page.getByText('Codex Companion接続済み')).toBeVisible();
  await page.getByLabel('作りたいポーズ').fill('力強く走っている形');
  await page.getByRole('button', { name: '候補を生成' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);

  const undo = page.getByRole('button', { name: 'Undo' });
  await expect(undo).toBeDisabled();
  await page
    .getByRole('article')
    .first()
    .getByRole('button', { name: '適用' })
    .click();
  await expect(undo).toBeEnabled();
});

test('recognizes a full-body sketch and offers candidates before applying', async ({
  page,
}) => {
  await page.goto('/');
  const canvas = page.getByLabel('全身スケッチ入力');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const circle = Array.from({ length: 17 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2;
    return { x: 180 + Math.cos(angle) * 24, y: 60 + Math.sin(angle) * 24 };
  });
  const strokes = [
    circle,
    [
      { x: 150, y: 100 },
      { x: 210, y: 100 },
      { x: 210, y: 230 },
      { x: 150, y: 230 },
      { x: 150, y: 100 },
    ],
    [
      { x: 150, y: 112 },
      { x: 112, y: 150 },
      { x: 72, y: 122 },
    ],
    [
      { x: 210, y: 112 },
      { x: 248, y: 150 },
      { x: 290, y: 112 },
    ],
    [
      { x: 164, y: 230 },
      { x: 138, y: 292 },
      { x: 112, y: 370 },
    ],
    [
      { x: 196, y: 230 },
      { x: 225, y: 292 },
      { x: 254, y: 370 },
    ],
  ];
  for (const stroke of strokes) await drawStroke(page, box, stroke);

  await page.getByRole('button', { name: '認識する' }).click();
  await expect(page.getByRole('article').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
  await page
    .getByRole('article')
    .first()
    .getByRole('button', { name: '適用' })
    .click();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
});

test('exports PNG and JPEG and remains usable at a 200-percent equivalent viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await page.goto('/');
  const hasHorizontalOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);

  const png = page.waitForEvent('download');
  await page.getByRole('button', { name: 'PNG保存' }).click();
  await expect((await png).suggestedFilename()).toBe('pose-canvas.png');

  const jpeg = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JPEG保存' }).click();
  await expect((await jpeg).suggestedFilename()).toBe('pose-canvas.jpeg');
});
