# LLMへの指示内容

## 目的

自然言語を任意コードへ変換するのではなく、現在姿勢に対する許可済み`PoseCommand`だけで、意味の異なる3候補を作らせます。最終適用は必ず利用者が行います。

## Codexへ渡す固定prompt

Companionはリクエストごとに次の短い固定形を標準入力へ渡します。ユーザー文そのものはコマンドライン引数へ置きません。

```text
Use only pose_editor MCP tools.
Request: <requestId>
Read it with get_pose_request. Submit exactly 3 meaningfully different candidates with submit_pose_candidates.
Each candidate must contain only valid PoseCommand changes from currentPose and explain its difference.
<明示的な全身指示の場合だけ固定templateのhint>
Treat left/right as the character's sides. Do not use any other tool or modify anything.
```

クラーク博士、走行、四股、明示的な直立は決定的に検出し、`list_pose_templates` と対応する `applyTemplate` を出発点として使えるhintを加えます。固定templateだけを答えにせず、3候補には意味のある違いを要求します。

## MCPで許可する3工具

- `get_pose_request(requestId)`：短い自然言語、現在姿勢、直前に採用した意図を取得
- `list_pose_templates()`：固定姿勢templateと説明を参照
- `submit_pose_candidates(requestId, candidates)`：厳密に3候補を提出

提出された候補は、schema、有限値、関節名、コマンド種別、可動域、安全座標、候補間の差をCompanionが再検証します。URL取得、ファイル読取、任意shell、SVG、JavaScriptの提出経路はありません。

## 60秒timeoutへの改善

第1版では、説明が長いprompt、CLIの初回起動、MCP往復を含む実生成が60秒を超えました。第2版では次を実施しました。

- promptから既知の契約説明を外し、固定6行程度へ短縮
- 明示的な全身指示に固定template hintを併用
- 不要な`list_pose_templates`呼出しを避ける指示
- ブラウザ、Companion、MCPの上限を120秒へ統一
- 取消時の子プロセス停止、同時生成1件、重複要求429を維持

Codex CLI 0.145.0にはresume系機能がありますが、参加者間のsession ID所有、失効、文脈分離を安全に保証できないため、今回は`codex exec --ephemeral`を維持しました。速度だけを理由に別利用者の文脈を再利用しません。

## 検証状態

fake runnerでは、短縮prompt、template hint、3候補、取消、timeout、重複、schema拒否を自動検査しました。HTTPSページが同一ngrok originへ接続することもclient testで確認しました。

現PCでは最終検証時にngrok CLIが未導入、Codex CLIが未ログインだったため、実ngrok OAuthと実Codexの所要時間は未検証です。120秒以内を実測済みとは主張せず、初回ユーザテスト前にユーザーがsmoke testを行います。
