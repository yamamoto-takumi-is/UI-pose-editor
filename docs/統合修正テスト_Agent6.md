# 親オーケストレーション・統合・修正・テスト計画 Agent 6

## 1. 役割と停止地点

Agent 6は唯一の親Agentであり、ユーザーが起動する唯一のCodexチャットである。

担当する範囲：

1. 事前条件と課題情報の確認
2. 基準スキャフォールドと共通契約
3. Agent 1〜5のsubagent起動・待機・結果回収
4. 統合、デバッグ、ブラウザ動作確認
5. `info/課題情報.txt` に対する最終適合性監査
6. 不足時の担当subagent再起動と修正
7. レポートドラフトと実装試行錯誤ログ

実装・動作確認・適合性監査・レポートドラフトまで完了したら停止する。外部公開、実ユーザテスト、動画撮影、最終レポート、発表資料、LMS提出は行わない。

## 2. Phase 0：開始ゲート

次を確認する。

- 現在のWindowsルートが `C:\Users\takum\UI`。WSLなら同じ実体の `/mnt/c/Users/takum/UI`
- `AGENTS.md` と全計画書を読める
- `info/課題情報.txt` が存在し、空でなく、文字化けしていない
- Git working treeの既存変更を把握した
- `git`、`node`、`npm`、`codex` が実行できる
- Codexのsubagent機能が有効で、`agent1_core`〜`agent5_companion` を参照できる

満たさない場合は実装せず、欠けた項目とユーザーの最小操作だけを返して停止する。

開始後は `report/実装試行錯誤ログ.md` を作り、日付、フェーズ、主要判断、subagentへの指示要約、失敗、修正、検証結果を簡潔に追記する。秘密情報や巨大な生ログは残さない。

## 3. Phase 1：基準スキャフォールド

### 作成

- React + TypeScript + Vite
- strict TypeScript
- ESLint、Prettier
- Vitest、Testing Library、Playwright
- GitHub Pages用build設定。ただし外部deployはしない
- `src/contracts/` の全型
- `src/app/` の最小shell
- 各モジュールの公開barrelと仮スタブ
- 共通fixture
- `.gitignore`, `.editorconfig`
- npm scripts

### 必須scripts

```text
npm run dev
npm run lint
npm run format:check
npm run typecheck
npm test
npm run test:e2e
npm run build
npm run preview
```

依存導入は `package.json` 作成後に一度だけ行う。Playwright Chromiumもその後に一度だけ導入する。根拠なく再インストール、cache削除、lockfile再生成を繰り返さない。

### 完了条件

- 最小状態でlint、format、typecheck、unit test、buildが成功
- 共通契約が共通計画と一致
- 基準コミットと `baseline/contracts-v1` タグ
- 成功後はユーザーへ返さず、Phase 2へ進む

## 4. Phase 2：Agent 1〜5をsubagentとして起動

### 4.1 起動方針

- `.codex/agents/*.toml` の `agent1_core`〜`agent5_companion` を使う。
- 別チャット、別worktree、別branchをユーザーに作らせない。
- 同じ作業ツリーを共有し、各Agentは計画書に定めた互いに重ならないパスだけを編集する。
- 利用可能な同時実行上限まで起動し、残りは枠が空き次第Agent 6が自動起動する。
- Agent 6は書込みsubagentが動いている間、共有ファイルを編集しない。
- subagentはcommit、lockfile変更、共有契約変更、ルート設定変更をしない。

### 4.2 各subagentに渡す内容

- `AGENTS.md`
- `docs/共通認識_実装計画書.md`
- 自分の `docs/実装計画_AgentN_*.md`
- `src/contracts/` の公開契約
- 所有パス
- 必須テスト
- 「親へは結論、変更ファイル、検査、仮定、制限、blockerだけを返す。生ログは返さない」

### 4.3 完了後の親確認

1. 全subagentの終了を待つ。
2. 変更ファイルが所有範囲内か確認する。
3. 共有契約、root設定、lockfileに無断変更がないか確認する。
4. 公開インターフェイスと単体テストを確認する。
5. 問題があれば同じAgentへ狭いfollow-upを1回ずつ送る。
6. 全モジュールが受理できたらAgent 6が統合コミットを作る。

## 5. 契約変更管理

- Agentのコードが契約に合わない場合、まずAgent側を修正する。
- 契約変更は全モジュールで明確に必要な場合だけ行う。
- `docs/契約変更提案.md` に変更前後、理由、影響、移行、テストを書く。
- 契約変更はAgent 6だけが1コミットへ隔離して実施する。

## 6. Phase 3：App統合

確認順序：

1. Agent 1：core
2. Agent 2：editor
3. Agent 4：features
4. Agent 3：sketch
5. Agent 5：llm/companion

各段階で差分、型検査、関係テスト、buildを確認する。

Agent 6が `src/app/` で次を接続する。

- 共通pose reducer
- PoseEditor
- SketchPanel
- LLMPanel
- generic CandidateTray
- Toolbar
- History
- Tutorial
- Telemetry consent/summary
- Preview/texture/export
- responsive layout
- error boundary

候補previewは現在Poseを変更せず `previewPose` と `highlightedParts` だけを変更する。

最低限、次の状態を排他的に扱う。

- idle
- pointer preview
- candidate preview
- tutorial locked
- reset confirmation
- exporting
- companion generating
- session summary

## 7. Phase 4：統合テスト

### 7.1 モジュール境界

- Pose serialize/deserialize
- Sketch resultからCandidateTray
- Candidate applyから履歴
- History restoreからeditor
- LLM responseからCandidateTray
- Exportが操作レイヤーを除外
- Telemetryが各sourceを区別

### 7.2 主要E2E

1. 初期立位を開く。
2. 手をドラッグし、ゴーストと照準を確認、Undo/Redo。
3. 関節をキーボードで動かす。
4. 全身スケッチを描き、候補preview後に適用。
5. 履歴保存、姿勢変更、復元。
6. 未保存状態でリセットし、3択を検証。
7. PNGとJPEGを保存。
8. チュートリアル開始、次へ、skip。
9. ログ同意前0件、同意後JSON/CSV。
10. Companionなしで通常操作。
11. fake CompanionでLLM 3候補。
12. 実Codex CLI＋姿勢MCPのsmoke test。認証・権限がある場合のみ。

### 7.3 課題ポーズ

クラーク博士、走行、四股を次の3方法で確認する。

- 直接操作だけ
- スケッチ後に直接修正
- LLM候補後に直接修正

見た目の完全一致ではなく、必要部位が操作可能で破綻しないことを検証する。

### 7.4 ブラウザとアクセシビリティ

- 最新Chrome
- 1024×768、1440×900
- 200% zoom
- キーボードのみの基本フロー
- フォーカス順、ダイアログ、ラベル
- コントラスト
- reduced motion
- Firefoxは可能なら確認し、未確認なら明記

### 7.5 性能・配布

- pointer dragで視覚的な遅延がない
- pointermoveごとにlocalStorageへ書かない
- スケッチ認識は通常入力で500ms以内を目標
- CompanionのNodeコードを静的bundleへ混入させない
- Companionが `dist/` を同一origin配信できる
- GitHub Pages向けbuildがローカルで成功
- 外部deployやpushはしない

## 8. デバッグと修正委任

- Agent 6はまず失敗を再現し、責任モジュールと境界のどちらかを判定する。
- モジュール内部なら担当Agentを再起動して、再現手順、失敗テスト、変更可能パスを渡す。
- 複数モジュールなら、独立修正を各担当へ並列委任し、境界修正だけAgent 6が行う。
- 1回目の修正後に対象テスト、2回目に関連テストを実行する。
- 同じ根本原因への修正は最大2回。新しい証拠なしに同じコマンドやinstallを反復しない。
- 2回失敗、認証・権限不足、環境依存、重大な設計曖昧性なら早期停止する。

## 9. Phase 5：`課題情報.txt` 適合性監査

実装とテスト完了後、`info/課題情報.txt` を再読する。

原文の各要件について次を表にする。

- 要件
- 対応実装
- 根拠ファイル
- 実行した検証
- 状態：適合／一部適合／人間作業待ち／不適合

特に確認する。

- 胴体形状と手足長が固定
- 列挙された操作自由度
- 直感性と独自性
- 生成AIコードをそのまま使わず、候補preview、制約、ログ等の工夫がある
- 図を含むインターフェイス説明を作れる
- AIとユーザーの役割分担を説明できる
- 2名、最小説明、その後3ポーズというユーザテスト設計
- レポート、過程、LLM指示、動画、ソース、実行物という提出物
- 7/27、3分、デモ推奨という発表要件

実装不足があれば適切なsubagentへ再委任し、再検証する。ユーザテスト結果、動画、発表、提出は「人間作業待ち」とし、結果を捏造しない。

## 10. Phase 6：レポートドラフト

`report/レポートドラフト.md` を作成する。`課題情報.txt` と実装済みコードだけを根拠にする。

必須章：

1. 課題の目的と要件
2. UI全体像と操作方法
3. 独自の工夫とHuman-in-the-loop設計
4. 計算原理：姿勢表現、FK、2-bone IK、制約、スケッチ認識
5. 実装：React/Vite/SVG、状態、履歴、ログ、画像出力
6. Codex CLI・Companion・MCPサーバーの構成、安全境界、提出版で未接続となる理由
7. 生成AI利用：計画書、Agent 6、Agent 1〜5のsubagent実装・デバッグと、ユーザーが決めた設計
8. 実装・試行錯誤と主要プロンプト
9. ユーザテスト計画と結果欄
10. 制限、考察、今後

図は実画面のスクリーンショットを可能な範囲で取得して挿入する。実ユーザテスト結果、公開URL、動画URL、最終考察は明確なプレースホルダーにする。

## 11. 完了報告と停止

次を簡潔に報告して停止する。

- 実装した機能
- 起動したsubagentと担当
- 主要commitと契約変更
- 全検査の成否
- 課題適合性監査の結果
- レポートドラフトの場所
- 仮定、既知の制限、未検証事項
- ユーザーが次に行うこと5〜8項目

早期停止の場合は、失敗の証拠、試した最大2回の修正、現在の安全な状態、再開に必要な最小操作だけを示す。未完了を完了と表現しない。
# 第2版 Agent 6 統合計画

## 所有範囲

- `src/app/**`, `src/styles/**`, `tests/app/**`, `tests/e2e/**`
- `scripts/run-local.ps1`, `scripts/run-local.cmd`
- `README.md`, `report/**`, `docs/**`
- 共有契約とルート設定は、統合に不可欠で影響を説明できる場合だけ変更する。

## 統合順序

1. 共通認識とAgent 1〜5の第2版計画を確定する。
2. 所有パスが重ならない5担当を同時実行枠の範囲で起動する。
3. Agent 6は、完成プレビューを最左の小列、直接編集を中央、スケッチを右上、LLMを右下に置く1024px基準の密なレイアウトへ更新する。
4. ローカル提出用スクリプトを作成する。LLMなしでビルド済み画面をlocalhostに配信し、URLを明示する。
5. 各担当の差分とテストを個別に確認してから統合テストを行う。
6. lint、typecheck、unit test、frontend build、Companion build、Playwright E2Eを実行する。
7. 1024pxと通常幅のスクリーンショットまたは同等のブラウザ確認を行い、課題適合性を再監査する。
8. 不足は元の担当へ限定再委任し、同じ原因の修正が2回失敗したら停止する。
9. reportのREADME、実装説明、LLM指示内容、レポートドラフト、試行錯誤ログへ第1版との差分を反映する。

## 受入条件

- localhost版はCodex/Companionなしで主要編集、スケッチ、保存、画像出力が使える。
- ngrok版は許可メールを1件以上指定しなければ起動せず、HTTPS URLとCompanionが同一originで動く。
- 1024px幅で主要な編集、スケッチ、LLM領域へ縦方向の過剰な往復なしに到達できる。
- 初期姿勢、太い腕、胴体回転、スケッチ整合、ガイド、スポットライト、テクスチャの改善が自動テストまたはブラウザ確認で証明される。
- 実ngrok OAuth、外部参加者、実Codex応答時間は、認証・参加者が利用できない限り未検証と明記する。
# 第3版 Agent 6 統合追補

1. 第3版の共通仕様とAgent 1〜4の所有範囲を確定してから並列委任する。
2. Agent 2の再現テストで、同一部位2回目のdrag不能の根本原因を確認する。
3. Agent 1のshoulder anchor変更を統合後、editor、preview、sketchが同じFK座標を使うことを監査する。
4. Agent 3の首・肩・股overlayと候補適用をfixtureおよびブラウザで確認する。
5. Agent 4のpreview腕textureと背景をDOM検査・スクリーンショットで確認する。
6. Agent 6はPlaywrightへ同一handle連続dragと第3版表示のE2Eを追加する。
7. lint、format、typecheck、unit、frontend/Companion build、Playwrightを全実行する。
8. `info/課題情報.txt`適合性、レポートドラフト、実装説明、試行錯誤ログへ第3版差分を追記する。

# 第4版 Agent 6 統合追補

1. 通常／逆順の非対称strokeが同じ関節角・bend hintになる。
2. 重なるlabelが異なる座標へ移動し、引出線を持つ。
3. zoom対象SVG内に案内文がなく、背景pointer downで選択だけが解除される。
4. 1024pxで左preview＋LLM、中央editor、右拡大sketchが並び、番号表示がない。
5. previewは連続腕2本・脚2本・太い首、texture、色edge、highlight、shadowを持つ。
6. 保存thumbnail clickだけではcommitせず、明示buttonで1 transactionを作る。
7. fake 502が経過時間、exit code、候補提出有無、伏字stderrを返し、browserが表示する。
8. lint、format、両typecheck、全unit、両build、全Playwrightを実行する。

# 第7版 Agent 6 統合追補

1. LLM候補3件が中央editor直下の同一行へ収まり、人物を覆わない。
2. スケッチ候補1件と閉じる操作が右sketch直下へ表示され、認識overlayを覆わない。
3. 未選択LLM候補中のスケッチ認識、未選択スケッチ候補中のLLM生成は実処理を開始せず、暗転dialogを表示する。
4. 複数警告は赤文字を縦に並べ、互いに重ならない。
5. 記録同意`pending`だけ最下部の確認ボタンへ誘導し、`declined`は閲覧不可を表示する。
6. focused unitと候補2経路のPlaywrightを先に実行し、画像を目視した後、全検査を行う。

# 第8版 Agent 6 統合追補

1. `info/ユーザーテストを踏まえた改善案.md`の全項目を第8版網羅性表へ割り当て、テスト前に未割当0件を確認する。
2. 起動直後は同意modalだけが操作可能で、本文記録checkboxがONである。同意／不同意後にアプリ操作を開始できる。
3. 1440×900と1024×768でeditor/sketch外枠高が一致し、LLM候補を含む主要領域にページ横スクロールがない。
4. top toolbar、editor toolbar、preview PNGの所属、4タイトル、旧英語／JPEG／keyboard案内の不在をDOM検査する。
5. 頭hit、肘膝mapping、通常制約撤廃、安全警告、last-click最前面をunitとpointer E2Eで検査する。
6. sketch認識後のbutton hover preview、leave復元、click適用を検査し、sketch candidate dockが存在しないことを確認する。
7. LLM候補はeditor直下に接続し、自然言語panel末尾の接続状態と注意文を確認する。
8. focused test後、lint、format、root/Companion typecheck、全unit、両build、全Playwrightを実行する。

# 第9版 Agent 6 統合追補

1. editor/sketchの高さを変えず、左列だけを内容高へ追従させる。
2. 1024×768で保存姿勢1件を作成し、preview末尾とLLMのCompanion状態が各card内に収まることを検査する。
3. 「全体表示」の不在、statusのSVG後配置とborderなしを検査する。
4. 終了済み文とclose-tab見出しの間隔を16px以下で検査する。
5. focused unit、全unit、両typecheck、lint、format、両build、Playwrightを通す。
