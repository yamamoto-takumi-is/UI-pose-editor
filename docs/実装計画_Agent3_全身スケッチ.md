# 実装計画 Agent 3：全身スケッチ入力と認識

## 1. 担当

`src/sketch/` と `tests/sketch/` のみを所有する。

## 2. 成果物

```text
src/sketch/
├── SketchPanel.tsx
├── SketchCanvas.tsx
├── SketchGuide.tsx
├── RecognitionOverlay.tsx
├── CandidateSummary.tsx
├── useStrokeCapture.ts
├── simplify.ts
├── normalize.ts
├── detectHead.ts
├── detectTorso.ts
├── classifyLimbs.ts
├── inferSkeleton.ts
├── poseFromSkeleton.ts
├── recognizer.ts
├── sketch.module.css
└── index.ts
tests/sketch/
├── simplify.test.ts
├── recognition.test.ts
├── ambiguity.test.ts
├── panel.test.tsx
└── fixtures/
```

## 3. 入力

- Pointer Eventsで複数ストロークを取る。
- 1ストロークは時刻付き点列。
- 点間距離が小さすぎる場合は間引く。
- Undo last stroke、スケッチを消去、認識を用意する。
- 最初のストロークで案内文を消し、例は薄く残す。

## 4. 認識パイプライン

1. 点列をスケッチ領域座標へ正規化。
2. Ramer–Douglas–Peucker法で単純化。
3. 閉曲線、面積、円形度から頭候補を求める。
4. 中央性、長さ、上下方向から胴体候補を求める。
5. 胴体上部を肩、下部を腰アンカーとする。
6. 残りの線を各アンカーへの距離と方向で四肢へ割り当てる。
7. 折れ曲がり最大点または弧長中点を肘・膝とする。
8. 終点を手足IK目標とする。
9. 固定長へ正規化し、Agent 1のIKで `PoseState` に変換する。
10. スコア違いの候補を最大3件返す。

## 5. 曖昧性

- 人物の右／左と画面の右／左を混同しない。
- 左右割当てが僅差なら、左右交換した候補も返す。
- 頭がない場合は胴体推定を継続するが警告する。
- 四肢が不足する場合、欠損部位だけ元姿勢を維持し警告する。
- 信頼度が0.55未満なら「認識が不確か」と表示する。
- 自動適用しない。

## 6. 認識オーバーレイ

- 認識した頭、胴体、各四肢を異なる色とラベルで表示。
- 色だけでなく「人物の右腕」等の短い文字を付ける。
- 推定関節を点、推定IK目標を照準で示す。
- 候補ごとに警告と信頼度を表示する。

## 7. 例示

- 入力前の領域に薄い棒人間例。
- その横または小カードに対応する完成キャラクター例。
- 「全身を描いてください。線の順序は自由です」と表示。
- 例は入力判定を妨げず、保存画像にも含めない。

## 8. テスト

手書きに近い固定fixtureで次を検証する。

- RDPが端点を保存。
- 頭、胴体、4肢の標準例。
- 描画順を変えても大きく結果が変わらない。
- 左右が曖昧な場合に複数候補。
- 頭欠損、片腕欠損、連続一本線。
- 極端に短いストロークをノイズ扱い。
- 認識結果の全Poseがvalidationを通る。
- 入力開始で案内文が消える。
- 消去と1ストロークUndo。

## 9. 非目標

- 任意のイラストや写真の認識。
- 機械学習モデル、Vision API。
- 完璧な人体推定。
- 認識結果の自動適用。

## 10. 完了報告

認識ルール、fixture、代表成功例、代表失敗例、信頼度の意味、テスト結果を記載する。
