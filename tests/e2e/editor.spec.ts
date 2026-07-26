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

async function dragSegmentFromNearLine(
  page: Page,
  handleId: string,
  delta: { x: number; y: number },
) {
  const svg = page.getByTestId('pose-editor');
  await svg.scrollIntoViewIfNeeded();
  const svgBox = await svg.boundingBox();
  const line = page.locator(`[data-handle="${handleId}"] .hitLine`);
  const attributes = await line.evaluate((element) => ({
    x1: Number(element.getAttribute('x1')),
    y1: Number(element.getAttribute('y1')),
    x2: Number(element.getAttribute('x2')),
    y2: Number(element.getAttribute('y2')),
  }));
  expect(svgBox).not.toBeNull();
  if (!svgBox) return;

  const scaleX = svgBox.width / 800;
  const scaleY = svgBox.height / 800;
  const dx = attributes.x2 - attributes.x1;
  const dy = attributes.y2 - attributes.y1;
  const length = Math.max(1, Math.hypot(dx, dy));
  const start = {
    x:
      svgBox.x +
      ((attributes.x1 + attributes.x2) / 2) * scaleX +
      (-dy / length) * 8,
    y:
      svgBox.y +
      ((attributes.y1 + attributes.y2) / 2) * scaleY +
      (dx / length) * 8,
  };
  const pointedHandle = await page.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x, y);
    return {
      handle:
        element
          ?.closest<SVGGElement>('[data-handle]')
          ?.getAttribute('data-handle') ?? null,
      target: element?.getAttribute('class') ?? element?.tagName ?? null,
    };
  }, start);
  expect(pointedHandle).toEqual({
    handle: handleId,
    target: expect.any(String),
  });
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + delta.x, start.y + delta.y, { steps: 4 });
  await page.mouse.up();
}

test('supports pointer editing, history save, reset, and optional tutorial', async ({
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
  await page.screenshot({
    path: 'report/figures/ui-overview-1440.png',
    fullPage: true,
  });

  await dragSegmentFromNearLine(page, 'segment:leftUpperArm', {
    x: -20,
    y: 16,
  });
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();

  await page.getByRole('button', { name: '履歴に保存' }).click();
  await expect(page.getByText('姿勢 1')).toBeVisible();

  await page.getByRole('button', { name: 'チュートリアル' }).click();
  await expect(
    page.getByRole('dialog', { name: '操作チュートリアル' }),
  ).toBeVisible();
  await expect(page.locator('[data-tutorial-spotlight]')).toBeVisible();
  await expect(page.locator('.tutorial-layer')).toHaveAttribute(
    'data-target',
    'editor',
  );
  await expect(page.locator('.tutorial-layer')).toHaveAttribute(
    'data-dialog-placement',
    'beside',
  );
  await expect(page.locator('.tutorial-cursor')).toHaveCount(0);
  await page.getByRole('button', { name: '次へ' }).click();
  await expect(page.locator('.tutorial-layer')).toHaveAttribute(
    'data-dialog-placement',
    'beside',
  );
  await page.getByRole('button', { name: '次へ' }).click();
  await expect(page.locator('.tutorial-layer')).toHaveAttribute(
    'data-target',
    'llm',
  );
  await expect(page.locator('.tutorial-layer')).toHaveAttribute(
    'data-dialog-placement',
    'vertical',
  );
  await page.getByRole('button', { name: 'スキップ' }).click();

  await dragSegmentFromNearLine(page, 'segment:leftUpperArm', {
    x: 16,
    y: -14,
  });
  await page.getByRole('button', { name: '姿勢をリセット' }).click();
  await expect(
    page.getByRole('dialog', { name: '姿勢をリセットしますか？' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'キャンセル' }).click();
});

test('guards records without consent and confirms the terminal finish screen', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('dialog', { name: '操作ログの同意' }),
  ).toBeVisible();
  await expect(
    page.getByRole('checkbox', { name: '自然言語の入力本文も記録する' }),
  ).toBeChecked();

  await page.getByRole('button', { name: '記録しない' }).click();
  await page.getByRole('button', { name: '記録を見る' }).click();
  await expect(
    page.getByText('同意していないので、記録を見ることはできません'),
  ).toBeVisible();
  await page.getByRole('button', { name: '閉じる' }).click();

  await page.getByRole('button', { name: 'アプリを終了' }).click();
  await expect(
    page.getByRole('dialog', { name: 'セッションを終了しますか？' }),
  ).toBeVisible();
  await page.getByRole('button', { name: '終了する' }).click();
  await expect(page.getByText('セッションを終了しました')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'タブを閉じてください' }),
  ).toBeVisible();
  const [finishedMessage, closeTabHeading] = await Promise.all([
    page.getByText('セッションを終了しました').boundingBox(),
    page.getByRole('heading', { name: 'タブを閉じてください' }).boundingBox(),
  ]);
  expect(finishedMessage).not.toBeNull();
  expect(closeTabHeading).not.toBeNull();
  if (finishedMessage && closeTabHeading) {
    expect(
      closeTabHeading.y - (finishedMessage.y + finishedMessage.height),
    ).toBeLessThanOrEqual(16);
  }
  await page.screenshot({
    path: 'report/figures/finish-screen.png',
    fullPage: true,
  });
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
            warnings:
              index === 0
                ? [
                    '左右の割り当てを確認してください',
                    '肩への接続を補正しました',
                  ]
                : [],
          })),
        },
      });
    },
  );

  await page.goto('/');
  await page.getByRole('button', { name: '記録しない' }).click();
  await expect(page.getByText('Codex Companion接続済み')).toBeVisible();
  await page.getByLabel('作りたいポーズ').fill('力強く走っている形');
  await page.getByRole('button', { name: '候補を生成' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(
    page.getByText(/生成に時間がかかったり意図と異なったり/),
  ).toBeVisible();

  const candidateDock = page.locator('.llm-candidate-dock');
  const candidateCards = candidateDock.getByRole('article');
  const [dockBox, editorBox, cardBoxes] = await Promise.all([
    candidateDock.boundingBox(),
    page.locator('.editor-card').boundingBox(),
    candidateCards.evaluateAll((cards) =>
      cards.map((card) => {
        const box = card.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      }),
    ),
  ]);
  expect(dockBox).not.toBeNull();
  expect(editorBox).not.toBeNull();
  if (dockBox && editorBox) {
    expect(dockBox.y).toBeGreaterThanOrEqual(
      editorBox.y + editorBox.height - 1,
    );
    expect(Math.abs(dockBox.x - editorBox.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(dockBox.width - editorBox.width)).toBeLessThanOrEqual(1);
  }
  expect(new Set(cardBoxes.map((box) => Math.round(box.y))).size).toBe(1);
  expect(cardBoxes.every((box) => box.width > 0)).toBe(true);
  if (dockBox) {
    expect(
      cardBoxes.every(
        (box) =>
          box.x >= dockBox.x && box.x + box.width <= dockBox.x + dockBox.width,
      ),
    ).toBe(true);
  }
  await expect(
    candidateCards.first().locator('.candidate-description'),
  ).toHaveCSS('-webkit-line-clamp', '2');
  const viewportFit = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    clientHeight: document.documentElement.clientHeight,
    scrollHeight: document.documentElement.scrollHeight,
  }));
  expect(viewportFit.scrollWidth).toBeLessThanOrEqual(viewportFit.clientWidth);
  expect(viewportFit.scrollHeight).toBeLessThanOrEqual(
    viewportFit.clientHeight,
  );
  const llmWarningBoxes = await candidateCards
    .first()
    .locator('.candidate-warning')
    .evaluateAll((warnings) =>
      warnings.map((warning) => {
        const box = warning.getBoundingClientRect();
        return { top: box.top, bottom: box.bottom };
      }),
    );
  expect(llmWarningBoxes).toHaveLength(2);
  expect(llmWarningBoxes[0]!.bottom).toBeLessThanOrEqual(
    llmWarningBoxes[1]!.top + 1,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
          document.documentElement.clientWidth &&
        document.documentElement.scrollHeight <=
          document.documentElement.clientHeight,
    ),
  ).toBe(true);
  await page.screenshot({
    path: 'report/figures/llm-candidates-horizontal.png',
    fullPage: true,
  });

  const sketchCanvas = page.getByLabel('全身スケッチ入力');
  await sketchCanvas.scrollIntoViewIfNeeded();
  const sketchBox = await sketchCanvas.boundingBox();
  expect(sketchBox).not.toBeNull();
  if (sketchBox) {
    await drawStroke(page, sketchBox, [
      { x: 150, y: 100 },
      { x: 210, y: 230 },
    ]);
  }
  await page.getByRole('button', { name: '認識する' }).click();
  const llmPendingDialog = page.getByRole('dialog', {
    name: '候補を先に確認してください',
  });
  await expect(llmPendingDialog).toContainText(
    'LLMの自然言語候補を適用するか否かが未選択です',
  );
  await llmPendingDialog.getByRole('button', { name: '閉じる' }).click();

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
  await page.goto('/');
  await page.getByRole('button', { name: '記録しない' }).click();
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
  const applySketch = page.getByRole('button', { name: '適用する' });
  await expect(applySketch).toBeEnabled();
  await expect(page.locator('.sketch-candidate-dock')).toHaveCount(0);
  await page.screenshot({
    path: 'report/figures/sketch-candidate-slot.png',
    fullPage: true,
  });
  for (const anchorId of [
    'neck-anchor',
    'leftArm-anchor',
    'rightArm-anchor',
    'leftLeg-anchor',
    'rightLeg-anchor',
  ]) {
    await expect(page.locator(`[data-overlay-id="${anchorId}"]`)).toBeVisible();
  }
  await page.locator('[data-tutorial-target="sketch"]').screenshot({
    path: 'report/figures/sketch-recognition-labels.png',
  });
  await page.getByLabel('作りたいポーズ').fill('走るポーズ');
  await page.getByRole('button', { name: '候補を生成' }).click();
  const pendingDialog = page.getByRole('dialog', {
    name: '候補を先に確認してください',
  });
  await expect(pendingDialog).toContainText(
    'スケッチを適用するか否かが未選択です',
  );
  await pendingDialog.getByRole('button', { name: '閉じる' }).click();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
  const editorLeftArm = page.locator(
    '[data-testid="character"] [data-part="leftUpperArm"]',
  );
  const beforeHover = await editorLeftArm.getAttribute('x2');
  await applySketch.hover();
  await expect(editorLeftArm).not.toHaveAttribute('x2', beforeHover ?? '');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
  await page.getByRole('heading', { name: '全身スケッチでポーズ作成' }).hover();
  await expect(editorLeftArm).toHaveAttribute('x2', beforeHover ?? '');
  await applySketch.hover();
  await applySketch.click();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
});

test('can drag the same selected arm segment twice from its wide hit area', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '記録しない' }).click();

  const visibleArm = page.locator('[data-part="leftUpperArm"]');
  await dragSegmentFromNearLine(page, 'segment:leftUpperArm', {
    x: -28,
    y: 20,
  });
  const afterFirst = await visibleArm.evaluate((element) => ({
    x2: element.getAttribute('x2'),
    y2: element.getAttribute('y2'),
  }));
  await expect(
    page.locator('[data-handle="segment:leftUpperArm"]'),
  ).toHaveAttribute('data-selected', 'true');
  const selectedHitWidth = await page
    .locator('[data-handle="segment:leftUpperArm"] .hitLine')
    .evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).strokeWidth),
    );
  expect(selectedHitWidth).toBeGreaterThanOrEqual(40);

  await dragSegmentFromNearLine(page, 'segment:leftUpperArm', {
    x: 22,
    y: -26,
  });
  const afterSecond = await visibleArm.evaluate((element) => ({
    x2: element.getAttribute('x2'),
    y2: element.getAttribute('y2'),
  }));

  expect(afterSecond).not.toEqual(afterFirst);
  await expect(
    page.locator('[data-testid="character"] [data-render-group]').last(),
  ).toHaveAttribute('data-render-group', 'leftArm');
  await expect(
    page.locator('[data-export-pose="primary"] [data-preview-layer]').last(),
  ).toHaveAttribute('data-preview-layer', 'leftArm');
  const editorBox = await page.getByTestId('pose-editor').boundingBox();
  expect(editorBox).not.toBeNull();
  if (editorBox) {
    await page
      .locator('.canvasBackground')
      .click({ position: { x: 4, y: 4 }, force: true });
    await expect(
      page.locator('[data-handle="segment:leftUpperArm"]'),
    ).not.toHaveAttribute('data-selected', 'true');
  }
  const undo = page.getByRole('button', { name: 'Undo' });
  await undo.click();
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(undo).toBeDisabled();
});

test('exports PNG and remains usable at a 200-percent equivalent viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await page.goto('/');
  await page.getByRole('button', { name: '記録しない' }).click();
  const hasHorizontalOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);

  const png = page.waitForEvent('download');
  await page.getByRole('button', { name: 'PNG保存' }).click();
  await expect((await png).suggestedFilename()).toBe('pose-canvas.png');

  await expect(page.getByRole('button', { name: 'JPEG保存' })).toHaveCount(0);
});

test('keeps the compact preview-editor-sketch layout at 1024 pixels', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await page.getByRole('button', { name: '記録しない' }).click();

  const preview = page.locator('.preview-card');
  const editor = page.locator('[data-tutorial-target="editor"]');
  const sketch = page.locator('[data-tutorial-target="sketch"]');
  const llm = page.locator('[data-tutorial-target="llm"]');

  await expect(preview).toBeVisible();
  await expect(editor).toBeVisible();
  await expect(sketch).toBeVisible();
  await expect(llm).toBeVisible();
  await expect(page.getByText('保存した姿勢はありません。')).toBeVisible();
  await expect(
    page.getByText('Codex Companion', { exact: false }).last(),
  ).toBeVisible();
  await page.getByRole('button', { name: '履歴に保存' }).click();
  await expect(page.getByText('姿勢 1')).toBeVisible();
  await expect(page.getByRole('button', { name: '全体表示' })).toHaveCount(0);
  const previewArms = preview.locator('[data-preview-arm]');
  await expect(previewArms).toHaveCount(2);
  for (const arm of await previewArms.all()) {
    await expect(arm).toHaveAttribute('stroke', 'url(#paper-pattern)');
  }
  await expect(preview.locator('[data-preview-background]')).toHaveAttribute(
    'fill',
    '#eef1ed',
  );

  const [previewBox, editorBox, sketchBox, llmBox] = await Promise.all([
    preview.boundingBox(),
    editor.boundingBox(),
    sketch.boundingBox(),
    llm.boundingBox(),
  ]);
  expect(previewBox).not.toBeNull();
  expect(editorBox).not.toBeNull();
  expect(sketchBox).not.toBeNull();
  expect(llmBox).not.toBeNull();
  if (!previewBox || !editorBox || !sketchBox || !llmBox) return;

  expect(previewBox.x).toBeLessThan(editorBox.x);
  expect(editorBox.x).toBeLessThan(sketchBox.x);
  expect(llmBox.x).toBeCloseTo(previewBox.x, 0);
  expect(llmBox.y).toBeGreaterThan(previewBox.y);
  expect(Math.abs(editorBox.height - sketchBox.height)).toBeLessThanOrEqual(1);
  const [savedPoseBox, companionStatusBox] = await Promise.all([
    page.getByText('姿勢 1').boundingBox(),
    page.getByText('Codex Companion', { exact: false }).last().boundingBox(),
  ]);
  expect(savedPoseBox).not.toBeNull();
  expect(companionStatusBox).not.toBeNull();
  if (savedPoseBox) {
    expect(savedPoseBox.y + savedPoseBox.height).toBeLessThanOrEqual(
      previewBox.y + previewBox.height,
    );
  }
  if (companionStatusBox) {
    expect(
      companionStatusBox.y + companionStatusBox.height,
    ).toBeLessThanOrEqual(llmBox.y + llmBox.height);
  }
  expect(
    await preview.evaluate(
      (element) => element.scrollHeight <= element.clientHeight + 1,
    ),
  ).toBe(true);
  expect(
    await llm.evaluate(
      (element) => element.scrollHeight <= element.clientHeight + 1,
    ),
  ).toBe(true);
  const editorStatus = page.locator('.editorStatusFixed');
  await expect(editorStatus).toHaveCSS('border-top-width', '0px');
  const [canvasBox, editorStatusBox] = await Promise.all([
    page.getByTestId('pose-editor').boundingBox(),
    editorStatus.boundingBox(),
  ]);
  expect(canvasBox).not.toBeNull();
  expect(editorStatusBox).not.toBeNull();
  if (canvasBox && editorStatusBox) {
    expect(editorStatusBox.y).toBeGreaterThanOrEqual(
      canvasBox.y + canvasBox.height,
    );
  }
  const editorHelpBox = await page.locator('.editorHelp').boundingBox();
  expect(editorHelpBox).not.toBeNull();
  if (editorHelpBox) {
    expect(editorHelpBox.y + editorHelpBox.height).toBeLessThanOrEqual(
      editorBox.y + editorBox.height,
    );
  }
  for (const title of [
    '完成プレビュー',
    'マウスで微調整',
    '全身スケッチでポーズ作成',
    '自然言語でポーズ作成',
  ]) {
    const heading = page.getByRole('heading', { name: title });
    await expect(heading).toHaveCSS('color', 'rgb(0, 95, 204)');
    expect(
      Number.parseInt(
        await heading.evaluate((node) => getComputedStyle(node).fontWeight),
        10,
      ),
    ).toBeGreaterThanOrEqual(700);
  }
  expect(sketchBox.width).toBeGreaterThan(previewBox.width);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollHeight <=
        document.documentElement.clientHeight,
    ),
  ).toBe(true);
  await page.screenshot({
    path: 'report/figures/ui-overview-1024.png',
    fullPage: true,
  });
});
