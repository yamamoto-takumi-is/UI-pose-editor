# 実装計画 Agent 4：履歴・チュートリアル・ログ・保存

## 1. 担当

`src/features/`, `tests/features/`, ローカル素材としての `public/` を所有する。ルート設定と `src/app/` は変更しない。

## 2. 成果物

```text
src/features/
├── history/
├── candidates/
├── tutorial/
├── telemetry/
├── export/
├── preview/
├── toolbar/
└── index.ts
tests/features/
├── history/
├── candidates/
├── tutorial/
├── telemetry/
└── export/
public/
└── textures/
```

## 3. Undo/Redo

- reducerとして実装し、`past`, `present`, `future` を持つ。
- `PoseTransaction` 単位で追加。
- 新規操作後はredoを破棄。
- 最大100操作。
- previewは履歴へ入れない。
- reset、history restore、sketch apply、LLM applyも1操作。

## 4. 保存履歴

- Undoとは別に最大8件。
- `PoseState`, thumbnail SVG data, texture id, savedAt, user labelを保存。
- `localStorage` 読み込み失敗や古いversionを安全に無視。
- サムネイル選択はpreviewのみ。「復元」でコミット。
- 削除と上限超過は確認する。

## 5. リセット確認

未保存かどうかは、現在Poseが初期立位または直近保存Poseと等価かで判定する。

表示する3操作：

1. 履歴に保存してリセット
2. 保存せずリセット
3. キャンセル

フォーカストラップ、Escape、初期フォーカスを実装する。

## 6. 汎用候補トレイ

スケッチとLLMが共用する。

- 最大3候補。
- ホバーまたはフォーカスで主エディタへpreview。
- changedPartsをハイライト。
- 「適用」でのみコミット。
- 「閉じる」でpreview破棄。
- ラベル、説明、警告、sourceを表示。

## 7. チュートリアル

- 自動開始しない。
- 3ステップ、約30秒。
- Enter／次へボタン、戻る、スキップ。
- 対象領域以外を暗くするが、対象は明瞭な輪郭も付ける。
- 模擬カーソルの動きはCSS/SVGで行い、実状態を書き換えない。
- チュートリアル中は編集callbackをブロックする。
- reduced motionでは静止図と文章へ切り替える。
- テクスチャは扱わない。

## 8. 完成プレビューとテクスチャ

- 最低3プリセット。
- 編集ハンドルを除外した完成状態だけを描く。
- テクスチャはローカルSVGパターンまたは画像。
- 外部ネットワークに依存しない。

## 9. PNG/JPEG保存

- SVGを複製し、操作用レイヤーとアクセシビリティ専用要素を除去。
- 選択テクスチャを含める。
- Canvasへ描画しBlobで保存。
- 背景ありJPEG、透明または背景選択可能PNG。
- Object URLを使用後にrevokeする。

## 10. テレメトリ

### 同意

- 明示的同意前はイベントを保存しない。
- ローカルのみで外部送信しない。
- prompt本文を保存する設定は別チェックにする。

### 実装

- 連番、sessionId、時刻を付与。
- pointermoveごとではなく、操作開始／確定／取消で記録。
- 無操作は5秒から開始し、復帰時に継続時間を記録。
- 「誤操作」ではなく観測イベントを記録。
- 終了時に概要、JSON、CSVを出す。
- CSVセルの式注入を避けるため、`=`, `+`, `-`, `@` で始まる文字列をエスケープする。

## 11. ツールバー部品

- Undo、Redo、リセット、ズーム、画像保存、チュートリアル、終了。
- disabled状態とショートカット説明。
- ズーム：50〜200%、－、＋、全体表示。
- 統合配置はAgent 6。Agent 4は制御コンポーネントとpropsだけ提供する。

## 12. テスト

- Undo/Redo分岐、上限、preview除外。
- 保存履歴の保存・復元・version不一致。
- リセット3択。
- candidate preview/apply/cancel。
- チュートリアルの任意開始、入力ブロック、skip、reduced motion。
- 同意前のログ0件。
- ログ順序、無操作、prompt設定。
- JSON/CSV出力とCSV式注入対策。
- PNG/JPEG生成のBlob形式。
- ダイアログのフォーカス制御。

## 13. 完了報告

変更ファイル、localStorageキー、ログ項目、素材ライセンス、テスト結果、既知の制限を記載する。
# 第2版 Agent 4 限定作業

- 所有パス: `src/features/**`, `tests/features/**`, `public/textures/**`
- チュートリアルを実画面の対象領域へ重なるスポットライト方式へ変更する。段階は直接編集、スケッチ、LLM、保存・出力とし、全段階でスキップ可能にする。
- 模擬カーソルや別画面の再現は使わず、現在の作業状態を変更しない。Escape、フォーカス制御、reduced motionを維持する。
- `data-tutorial-target` でAgent 6の配置領域を参照し、対象不在時もダイアログが操作可能な位置に退避する。
- 紙、ストライプ、ドットの各テクスチャを、陰影、密度、輪郭との調和を含む完成品らしい表現へ更新する。
- チュートリアルの段階、スキップ、対象指定、テクスチャ選択のテストを実行する。
- `src/app/`、`src/editor/`、共有契約、ルート設定、lockfile は編集しない。
# 第3版 Agent 4 限定作業

- 今回に限り所有パスを `src/app/App.tsx`, `tests/app/**` の完成preview生成部分へ限定する。
- 完成previewの腕を太い面として描画し、胴体と同じtexture fillを適用する。細い棒線へ戻さない。
- preview背景を低彩度の淡色へ更新し、紙・stripe・dotの可読性を維持する。
- 保存サムネイル用SVGと画面preview、画像exportで表現が一致するようにする。
- DOM/SVG testで腕の面、pattern fill、背景色、4腕segmentを検査する。
- `src/features/**`、editor/core/sketch、共有契約、root設定、lockfileを編集しない。

# 第4版 配置・完成表現・保存適用

- 左列へ完成previewとLLM、中央へeditor、右列へ拡大sketchを配置し、番号を削除する。
- previewの腕・脚は関節をまたぐ連続形状、首は太い形状とし、色付きedge、texture、gradient highlight、drop shadowを統一する。
- 保存画像clickはpreviewだけにし、「この候補を右に適用」でcommitする。「プレビューを閉じる」は廃止する。
- tutorialの4 spotlightは配置変更後も同じ実領域を指す。

# 第5版 記録・終了・案内配置

- Toolbarへ「記録を見る」を追加する。同意状態が`pending`または`declined`なら記録を開かず、指定理由をdialog表示する。
- 終了は確認dialogを経て、暗い編集不能画面に「セッションを終了しました」「タブを閉じてください」を表示する。
- tutorial 1/4・2/4は対象の横へ、3/4・4/4は従来どおり上下へ説明を置き、全段階をviewport内へclampする。
- 完成previewは四肢・首より胴体を前面に描画し、頭を最前面に保つ。

# 第6版 候補表示

- 自然言語候補3件はworkspaceより前のdocument flowへ横1列で置き、editor・preview・sketchと重ならない。
- 各cardは候補種別、短い名称、最大2行の説明、警告、適用ボタンをcompactに表示する。
- 1024px以下でも横一列を維持し、必要な場合だけ候補領域内を横スクロールする。

# 第7版 候補スロットと同意案内

- LLM候補を中央editor直下、スケッチ候補を右sketch直下のgrid slotへ分離する。
- 候補入力元の競合時は背景を暗くしたmodal dialogを表示し、候補選択前の上書きを防ぐ。
- 記録同意`pending`は画面最下部の同意ボタンへ誘導し、`declined`とは文言を分ける。

# ユーザーテスト後改善

- 記録同意はアプリ起動時のmodalで必ず選択させ、選択前は背面を暗くして操作不能にする。同意文をローカル保存・外部非送信が明確な表現へ改め、自然言語の入力本文を記録するcheckboxは初期選択とする。
- Toolbarを、最上部の「チュートリアル」「記録を見る」「アプリを終了」と、微調整枠内のUndo／Redo／姿勢リセット／人形Zoomへ分割する。記録確認と終了確認への導線は最上部に維持する。
- 画像保存は完成preview内のPNG保存だけを提供し、JPEG保存UIを廃止する。
- `GlobalToolbar`、`EditorToolbar`、`FinishedPreview`、`TelemetryConsent`のfocused testを追加・更新し、対象10 test、ESLint、Prettier、`git diff --check`の成功を確認した。

# 第9版 最終表示調整

- 完成previewと自然言語欄は固定分割高で切らず、内容に応じた縦幅を確保する。
- 終了済み画面は中央flexで2文を近接配置し、不自然な大余白をなくす。
