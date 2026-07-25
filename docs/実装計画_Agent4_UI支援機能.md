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
