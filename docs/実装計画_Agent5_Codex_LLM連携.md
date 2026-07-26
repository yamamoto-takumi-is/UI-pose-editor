# 実装計画 Agent 5：Codex・LLM連携

## 1. 担当

`src/llm/`, `companion/`, `tests/companion/` を所有する。静的アプリがCompanionなしで動くことを壊さない。

## 2. 全体構成

```mermaid
flowchart LR
    UI["ブラウザの自然言語欄"] --> HTTP["localhost Companion"]
    HTTP --> CLI["認証済み Codex CLI"]
    CLI --> MCP["姿勢MCPツール"]
    MCP --> HTTP
    HTTP --> UI
```

MCPは姿勢の取得、テンプレート参照、候補提出という制限された道具をCodexに提供する。自然言語理解はCodexが行う。

## 3. 成果物

```text
src/llm/
├── LLMPanel.tsx
├── CompanionStatus.tsx
├── companionClient.ts
├── validation.ts
├── llm.module.css
└── index.ts
companion/
├── src/
│   ├── server.ts
│   ├── config.ts
│   ├── routes/
│   ├── mcp/
│   ├── codex/
│   ├── schemas/
│   └── store/
├── tests/
├── package.json
├── tsconfig.json
├── README.md
└── .env.example
tests/companion/
├── client.test.ts
├── contract.test.ts
├── mcp.test.ts
└── unavailable.test.ts
```

## 4. ブラウザ側

- 起動時と自然言語パネルを開いた時に `/health` を確認。
- 未接続はエラー扱いではなく、説明とローカル起動手順を表示。
- prompt上限500文字。
- currentPoseと前回採用意図を送る。
- 送信中の取消、60秒タイムアウト、再試行。
- 候補は共通候補トレイへ渡し、自動適用しない。
- 「もっと大げさに」のため、前回採用したintentを保持する。

## 5. Companion HTTP

- `127.0.0.1:4317` だけでlistenする。既定でLAN公開しない。
- `dist/` が存在する場合は `/` から静的フロントエンドを配信する。
- 動画・発表時は同一originの `http://127.0.0.1:4317/` を開く。
- 許可originは同一originと開発用Vite URLのみ。GitHub Pagesからの接続はデモ要件にしない。
- JSON本文サイズ上限64 KiB。
- 同時生成は1件。新しい要求をキューするか429を返す。
- requestIdを全ログへ付与。
- 任意URL取得、任意ファイル読取、任意シェル文字列を受け付けない。
- promptをシェル引数へ直接連結しない。
- APIキーを要求・保存しない。

## 6. MCPツール

Companionは `/mcp` でStreamable HTTP MCPサーバーとしても動作する。

最低限、次を提供する。

```text
get_pose_request(requestId)
list_pose_templates()
submit_pose_candidates(requestId, candidates)
```

- `get_pose_request` はprompt、currentPose、previousAcceptedIntentのみ返す。
- `list_pose_templates` は固定テンプレートと意味説明を返す。
- `submit_pose_candidates` は候補を1〜3件受け取る。
- 候補は許可された `PoseCommand` の配列として提出させる。
- サーバー側でコマンドを適用し、制約、有限値、スキーマを検証して最終 `PoseCandidate` にする。
- 任意コード、SVG、JavaScript、シェルコマンドは受理しない。

リポジトリに事前配置された `.codex/config.toml` の次の設定を契約として使う。Agent 5はこの共有ファイルを編集しない。変更が不可避なら、差分案だけをAgent 6へ返す。

```toml
[mcp_servers.pose_editor]
url = "http://127.0.0.1:4317/mcp"
enabled = true
required = false
enabled_tools = [
  "get_pose_request",
  "list_pose_templates",
  "submit_pose_candidates",
]
default_tools_approval_mode = "approve"
tool_timeout_sec = 60
```

MCPツールはローカルの候補storeだけを読み書きし、ファイルや外部システムを変更しない。

## 7. Codex呼び出し

- 認証済みCodex CLIを子プロセスとして呼ぶ。
- 実際に利用可能なCLIオプションを `codex --help` で確認してから実装する。
- 標準入力または安全な一時ファイルで固定プロンプトを渡し、シェル展開しない。
- Codexへ次を指示する。
  1. requestIdの現在姿勢をMCPで読む。
  2. 必要ならテンプレートを読む。
  3. 意味の異なる3候補を作る。
  4. 変更を `PoseCommand` だけで表す。
  5. 候補をMCPへ提出する。
  6. 任意コードやファイル変更を行わない。
- CLI終了後、MCP storeに候補がなければ型付き失敗を返す。
- Codex CLIのバージョン差をREADMEへ記録する。

## 8. 自然言語の方針

- 相対指示：「人物の右腕をもっと上げて」。
- 全身指示：「力強く走っている形」。
- 文脈指示：「もっと大げさに」。
- 人物の左右を優先し、画面左右と区別する。
- 3候補は変化量やテンプレート解釈を少しずつ変える。
- 現在Poseを無視して毎回立位から作り直さない。ただし明示的な全身指示ではテンプレート利用可。

## 9. テスト

Codex CLIを通常テストで実際に呼ばず、fake runnerを注入する。

- health connected/unavailable。
- request/response契約。
- prompt長、本文サイズ、origin。
- MCPツールの入力検証。
- 不正関節、NaN、4候補、任意コード文字列の拒否。
- fake Codexが3候補を提出。
- 候補未提出、timeout、CLI非ゼロ終了。
- ブラウザclientのabortとtimeout。
- CompanionがなくてもLLMPanelがクラッシュしない。

実Codexを用いるsmoke testは別コマンドにし、通常CIでは実行しない。

## 10. READMEに必ず書くこと

- 必要条件：Node.js、Codex CLI、ChatGPTアカウントでの認証。
- APIキー不要だがCodex利用枠を消費する。
- 起動、停止、接続確認。
- デモでは `npm run build` 後にCompanionから同一origin配信すること。
- 静的提出版では未接続となること。
- 動画撮影時の確認手順。
- トラブル時のログ場所。ただし秘密情報を記録しない。

## 11. 完了報告

利用したCodex CLIバージョン、MCPツール、HTTP契約、security controls、fake/実smoke test結果、既知の制限を記載する。
# 第2版 Agent 5 限定作業

- 所有パス: `src/llm/**`, `companion/**`, `tests/companion/**`, `scripts/run-user-test-ngrok.ps1`, `scripts/run-user-test-ngrok.cmd`
- リクエスト固有promptを短縮し、固定の出力契約・候補生成手順は Companion 側テンプレートにまとめる。
- Codex CLI のセッション再利用は、現行CLIが提供する安定した非対話インターフェイスを確認できる場合だけ採用する。確認できない場合は安全な単発実行を維持する。
- 明示的な全身指示では固定テンプレートを候補生成の補助に使えるようにし、3候補の差分説明とサーバー検証は維持する。
- タイムアウトは60秒以内を目標にし、実環境で不足する場合はブラウザと Companion を120秒で一致させる。取消、重複要求、遅延応答の扱いをテストする。
- ngrokスクリプトは、OAuth provider（既定はGoogle）と許可メールを指定し、許可メールなしでは起動しない。ngrokを先に起動してHTTPS URLを取得し、そのoriginだけを許可してCompanionを起動する。終了時は自身が起動した子プロセスだけを停止する。
- ngrok authtoken、参加者メール、認証情報をファイルへ保存しない。
- `src/app/`、共有契約、ルート設定、lockfile は編集しない。

# 第4版 502診断

- browserとCompanionの診断上限を300秒へ一時拡張する。上限延長自体はtokenを消費せず、継続生成分だけが利用量になり得る。
- 失敗responseへerror code、request ID、経過ms、exit code、候補提出有無、安全化したstderr要約を含める。
- stderrはANSI、Bearer値、email、token/key/secret/code query値を伏せ、末尾8行・1200文字に制限する。promptやOAuth情報は記録しない。
- terminalは成功時に経過msと候補数、失敗時に同じ診断を構造化JSONで記録する。

# 第5版 MCP候補schema

- `submit_pose_candidates`のMCP入力schemaへ、exact 3 candidates、候補の許可key、1〜32 command、全`PoseCommand` discriminated unionを明記する。
- promptへ公開schemaと一致する正規例を1つ示し、複数のwrapper形式を試行させない。
- validation errorは`candidates[0].commands[1]...`のようなpath付きで返し、修正可能な診断にする。
- 86.9秒・exit code 0・候補なしの502はtimeoutではなくschema拒否として扱い、単純な上限延長を修正策にしない。

# 第6版 人物左右・信頼性表示

- MCP schemaのjoint/effector説明へ、人物左＝正面表示の画面右、人物右＝画面左を明記する。
- Codex promptにも同じ規約を重複明記し、screen sideに合わせてIDをmirrorしないよう指示する。
- runningでは人物右腕＋人物左脚の対角運動と、意図しないlimb crossing回避を明示する。
- canonical exampleの`rightHand` targetを画面左へ置き、説明との矛盾を解消する。
- LLM欄には遅延・意図不一致の可能性と確認後適用を短い注意文で表示する。

# 第7版 LLM候補欄と生成ガード

- LLM候補3件は中央editor直下へ横一列で表示し、狭いカード内でも候補名と適用操作を判読できる構造にする。
- 未選択スケッチ候補がある場合はCompanionへrequestを送らず、先にスケッチ候補を適用または閉じるようdialog表示する。
- 同一LLM入力元の再生成は許可し、既存の診断・timeout・MCP schema契約は変更しない。

# ユーザーテスト後改善

- 親カードのタイトルを「自然言語でポーズ作成」に統一し、「任意のローカル接続」chipとパネル内部の重複見出しを削除する。
- Companionの接続状態は欄の最下部へ置き、接続済みは緑、未接続・エラーはオレンジの既存表現を維持する。
- 注意文へ「稀にCodexからエラーが返ってくる可能性があります」を追記し、入力例を「例：棒立ちの人のポーズ」に変更する。
- gap、textarea高、注意・診断欄の余白を圧縮し、生成・取消・再試行・接続診断は維持する。
- 対象unit test、typecheck、ESLint、Prettier、`git diff --check`で検査する。
