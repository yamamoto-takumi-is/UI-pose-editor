# 実装計画 Agent 2：SVG描画と直接操作

## 1. 担当

`src/editor/` と `tests/editor/` のみを所有する。姿勢計算は `src/core` の公開APIをブラックボックスとして使う。

## 2. 成果物

```text
src/editor/
├── PoseEditor.tsx
├── CharacterSvg.tsx
├── InteractionLayer.tsx
├── Handles.tsx
├── GhostPose.tsx
├── ConstraintFeedback.tsx
├── usePointerInteraction.ts
├── useKeyboardInteraction.ts
├── hitTargets.ts
├── editor.module.css
└── index.ts
tests/editor/
├── rendering.test.tsx
├── pointerInteraction.test.tsx
├── keyboardInteraction.test.tsx
└── accessibility.test.tsx
```

## 3. コンポーネント境界

`PoseEditor` は共通の `PoseEditorProps` だけを受ける。履歴やグローバル状態を内部に持たない。

- ドラッグ中：`onPreviewPose`
- ドラッグ確定：`onCommitPose`
- キャンセル：`onPreviewPose(null)`
- 選択変更：`onSelectionChange`
- 制約：`onConstraintFeedback`

## 4. SVGレイヤー順

1. 背景
2. ドラッグ開始姿勢のゴースト
3. 完成キャラクター
4. 変更部位ハイライト
5. IK目標・軌跡
6. 可視ハンドル
7. 透明な拡大ヒット領域
8. ステータス表示

透明ヒット領域は `pointer-events` を受けるが、保存画像には含めない。

## 5. Pointer操作

- Mouse EventsではなくPointer Eventsを使う。
- `setPointerCapture` を使い、キャンバス外へ移動してもドラッグを継続する。
- `pointercancel`, `lostpointercapture`, `Escape` を処理する。
- ドラッグ開始時のPoseを固定し、毎フレームそれを基準に差分計算する。累積誤差を避ける。
- `requestAnimationFrame` で過剰な更新を抑える。
- 0移動のドラッグはコミットしない。
- `pointerup` 1回につき履歴コミット1回。

## 6. 操作マッピング

- 胴体中央：平行移動。
- 胴体上の回転ハンドル：胴体回転。
- 手足：IK。
- 骨：親関節中心のFK。
- 丸い関節：関節回転。
- 頭：首関節回転。

操作中は次を同時表示する。

- 選択部位：太線＋ハンドル形状変化。
- 元姿勢：破線ゴースト。
- IK：照準と基点から目標への補助線。
- 操作名：上端の固定ステータス。
- 制約到達：警告アイコン＋短文。

## 7. キーボード

- SVG全体をフォーカス可能にする。
- Tabで主要ハンドルを巡回できる。
- 矢印とShift+矢印は共通計画どおり。
- Enter/Spaceでハンドル選択。
- Escapeで解除。
- テキスト入力中はグローバルキー処理をしない。
- 画面スクロール防止は編集領域にフォーカス中だけ行う。

## 8. ズーム

- `zoom` propは0.5〜2.0。
- viewBox中心を保って全体を拡大縮小する。
- カーソル付近の拡大鏡は実装しない。
- 見た目の拡大後もヒット領域が実用サイズを保つ。

## 9. アクセシビリティ

- 全ハンドルに日本語の `aria-label`。
- 選択、制約、操作方法を色以外でも表す。
- フォーカスリングを消さない。
- 主要ターゲットは原則40px相当。
- 自動アニメーションは `prefers-reduced-motion` を尊重する。

## 10. テスト

- 初期姿勢の部位とハンドルが存在。
- 見た目より広い透明ヒット領域。
- 胴体移動、回転、関節FK、手足IKのcallback。
- ドラッグ中はpreview、解放時にcommitが1回。
- Escapeとpointer cancelで復元。
- 矢印とShift+矢印。
- 入力欄フォーカス時にショートカット無効。
- `aria-label` とフォーカス順。
- preview candidateの変更部位ハイライト。

## 11. 完了報告

変更ファイル、操作マッピング、検証したブラウザ、テスト結果、既知のUI制限を記載する。
# 第2版 Agent 2 限定作業

- 所有パス: `src/editor/**`, `tests/editor/**`
- 腕の表示を太くし、見た目以上のポインター当たり判定を確保する。
- 胴体中央ハンドルのドラッグは平行移動、胴体面の中央以外のドラッグは回転にする。既存の回転ハンドル、キーボード操作、制約表示を壊さない。
- 胴体面、腕、関節の重なりでは、小さい明示ハンドルを優先する。
- マウス、タッチ相当ポインター、キーボード、アクセシビリティ名を検査する。
- `src/app/`、`src/core/`、共有契約、ルート設定、lockfile は編集しない。
# 第3版 Agent 2 限定作業

- 所有パス: `src/editor/**`, `tests/editor/**`
- 1回drag後も選択表示が残る同一部位を、2回目のpointerdownから再びdragできない不具合を再現して原因を特定する。
- selected state、pointer capture、drag state、preview stateを監査し、見た目と操作可能性を一致させる。
- 同一handleの連続2 drag、別handle、clickのみ、pointercancel、touch相当を回帰テストする。
- 選択表示を消すだけで症状を隠さず、再選択・再dragが成立することを検査する。
- 他Agent領域、共有契約、root設定、lockfileを編集しない。

# 第4版 背景解除と固定案内

- status案内はzoom対象SVG外へ置き、文字サイズを固定する。
- `canvasBackground`のpointer downだけでselectionとpreviewを解除する。人形・handle操作では解除しない。
- 背景解除後も現在姿勢とUndo履歴は変更しない。

# ユーザーテスト後改善

- 公開契約 `PoseEditorProps.renderOrder` を受け取り、末尾の部位ほど前面になるよう描画する。腕・脚は上部と下部を同じグループとして編集欄と完成プレビューへ即時反映する。
- 頭の透明ヒット領域を固定半径から、表示円全体と実用余白を含む半径へ拡大する。
- 肘・膝の丸いヒット領域は関節単体ではなく、対応する上腕・太ももを選択し、肩・股関節を基点に腕・脚全体を回転する。
- Tab、矢印キー、Shift併用、Enter、Spaceによる編集と案内文を廃止する。ドラッグ中のEscape取消だけは安全な復元操作として維持する。
- 通常の関節可動域制約は適用せず、非有限値・座標・角度の安全上限だけを維持し、到達時は従来どおり警告する。
- 固定案内を「体の部位を選択してポーズを編集」、下部説明を「最後に選択した部位が最前面に表示されます」へ変更する。
- 検査結果: editor Vitest 4ファイル41件、TypeScript型検査、ESLint、Prettier、`git diff --check` がすべて成功。

# 第9版 最終表示調整

- editor zoomから「全体表示」を削除し、縮小・倍率・拡大だけを残す。
- 状態説明を枠なしでSVG直下へ置き、前面順の補足と下端にまとめる。
