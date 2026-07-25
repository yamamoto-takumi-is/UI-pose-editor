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
