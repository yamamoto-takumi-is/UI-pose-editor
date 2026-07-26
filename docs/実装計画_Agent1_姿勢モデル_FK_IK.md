# 実装計画 Agent 1：姿勢モデル・FK・IK・制約

## 1. 担当

`src/core/` と `tests/core/` のみを所有する。`src/contracts/` は変更しない。

## 2. 成果物

```text
src/core/
├── dimensions.ts
├── standingPose.ts
├── forwardKinematics.ts
├── inverseKinematics.ts
├── constraints.ts
├── poseCommands.ts
├── poseTemplates.ts
├── validation.ts
├── math.ts
└── index.ts
tests/core/
├── forwardKinematics.test.ts
├── inverseKinematics.test.ts
├── constraints.test.ts
├── poseCommands.test.ts
├── poseTemplates.test.ts
└── validation.test.ts
```

## 3. 実装順

1. 固定寸法と初期立位。
2. 角度正規化、有限値検査、距離等の数学関数。
3. FK。
4. 制約。
5. 解析的two-bone IK。
6. `PoseCommand` 適用。
7. ポーズテンプレート。
8. 単体テストと公開export。

## 4. FK仕様

- 行列または明示的な回転・平行移動で実装する。
- すべて純粋関数。
- 胴体四隅、首、頭中心、肩、肘、手、腰中心、股、膝、足を返す。
- 腰角は左右股関節の親フレームに反映する。
- 各描画セグメントの世界角も返す。
- 描画側に重複計算をさせない。

## 5. 制約

デフォルト角度上限は次の値から開始し、すべて一箇所に定義する。

| 関節 | 下限 | 上限 |
|---|---:|---:|
| neck | -70° | 70° |
| waist | -45° | 45° |
| left/right shoulder | -170° | 170° |
| left/right elbow | -150° | 150° |
| left/right hip | -130° | 130° |
| left/right knee | -150° | 150° |

- これは厳密な人体制約ではなく安全上限。
- IKは `bendHints` と現在角度に最も近い解を優先する。
- 到達不能目標は最大到達円へ射影し、`clamped: true` と理由を返す。
- 制約解除時も各角度を `[-2π, 2π]`、座標を有限な安全範囲に保つ。

## 6. IK

- 腕・脚は固定長の2リンク解析解。
- 余弦定理で中間関節候補を2つ計算する。
- 次の優先順位で解を選ぶ。
  1. 有限である。
  2. 制約内である。
  3. 現在の `bendHints` と一致する。
  4. 現在の角度からの差が小さい。
- 特異点、目標が基点と一致、最大／最小到達距離外を明示的に処理する。
- 入力 `PoseState` を変更しない。

## 7. テンプレート

最低限：

- `standing`
- `clark`
- `running`
- `shiko`

各テンプレートは正規化した胴体位置と関節角を持つ。名前だけでなく、なぜその姿勢に見えるかを短いメタデータで持つ。LLM側はテンプレートIDしか指定しない。

## 8. テスト

最低限、次を数値許容誤差付きで検証する。

- 初期立位で左右対称。
- 固定長がすべてのFK結果で保存される。
- 胴体平行移動で全点が同量移動。
- 胴体回転で胴体中心からの距離が保存。
- IK後の手足が到達可能目標に一致。
- 到達不能目標で最大伸長。
- IKを連続移動しても肘・膝が不意に反転しない。
- 各制約の上下限。
- 不正値を拒否。
- 各テンプレートが有効な姿勢。
- すべての `PoseCommand` が決定的。

## 9. 完了報告

- 変更ファイル
- 採用した寸法
- 数学上の仮定
- テスト結果
- 制約やIKの既知の限界
- 共通契約変更が必要と思われる点。ただし自分では変更しない。
# 第2版 Agent 1 限定作業

- 所有パス: `src/core/**`, `tests/core/**`
- 公開契約は変更しない。`PoseState`、`PoseCommand`、座標系、制約値の既存契約を使う。
- 初期姿勢を、両腕を自然に広げ、関節・胴体が重ならない姿勢へ更新する。
- スケッチ・LLM・リセットが参照する姿勢テンプレートにも同じ自然さを反映する。
- FK、IK、制約、テンプレートの既存テストを維持し、初期姿勢の左右対称性、有限値、制約内であることを追加検査する。
- `src/app/`、`src/editor/`、共有契約、ルート設定、lockfile は編集しない。
# 第3版 Agent 1 限定作業

- 所有パス: `src/core/**`, `tests/core/**`
- shoulder anchorを胴体上2隅から小さく下げる。左右対称、固定腕長、既存PoseState/FK/IK契約を維持する。
- 完成previewやsketch側へ独自座標を追加せず、`computeJointPositions`の結果を唯一の座標源とする。
- anchor位置、左右対称性、上腕・前腕固定長、既存template有効性を検査する。
- 他Agent領域、共有契約、root設定、lockfileを編集しない。

# 第6版 走行template

- 人物右腕と人物左脚、人物左腕と人物右脚を対にした非対称な走行姿勢へ更新する。
- 正面表示の人物左右を維持し、左右の膝が胴体中心線を意図せず横断しないことを数値検査する。
- template適用後も固定骨長、有限値、共有関節制約を維持する。
