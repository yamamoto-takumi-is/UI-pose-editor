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
Canonical submit_pose_candidates arguments example (structure only; choose commands and values that match the actual request):
{"requestId":"<requestId>","candidates":[...exactly 3 candidates...]}
<明示的な全身指示の場合だけ固定templateのhint>
Coordinate convention: left/right always mean the character's anatomical sides.
In the front-facing canvas, character-left is screen-right and character-right is screen-left.
Never mirror joint or effector IDs to match screen sides.
<runningの場合：人物右腕＋人物左脚の対角運動、意図しない交差を避ける>
Do not use any other tool or modify anything.
```

クラーク博士、走行、四股、明示的な直立は決定的に検出し、`list_pose_templates` と対応する `applyTemplate` を出発点として使えるhintを加えます。固定templateだけを答えにせず、3候補には意味のある違いを要求します。

## MCPで許可する3工具

- `get_pose_request(requestId)`：短い自然言語、現在姿勢、直前に採用した意図を取得
- `list_pose_templates()`：固定姿勢templateと説明を参照
- `submit_pose_candidates(requestId, candidates)`：厳密に3候補を提出

提出された候補は、schema、有限値、関節名、コマンド種別、可動域、安全座標、候補間の差をCompanionが再検証します。URL取得、ファイル読取、任意shell、SVG、JavaScriptの提出経路はありません。

第5版では`submit_pose_candidates`のMCP schemaへ、3候補の配列、候補の許可field、command数、`translateTorso`、`rotateTorso`、`rotateJoint`、`setJoint`、`moveEffector`、`applyTemplate`の全variantを公開しました。promptにも同じschemaの正規例を1つだけ含めます。不正時は`candidates[0].commands[0].joint`のように候補番号とfield pathを返します。

第6版ではjoint/effectorの人物左右をschema説明にも追加しました。正面表示では人物左＝画面右、人物右＝画面左です。従来の正規例は`rightHand`目標を画面右へ置いていたため、画面左へ修正しました。running hintでは人物右腕＋人物左脚、人物左腕＋人物右脚の対角運動と、意図しないlimb crossingの回避を要求します。

## 60秒timeoutと502診断への改善

第1版では、説明が長いprompt、CLIの初回起動、MCP往復を含む実生成が60秒を超えました。第2版では次を実施しました。

- promptから既知の契約説明を外し、固定6行程度へ短縮
- 明示的な全身指示に固定template hintを併用
- 不要な`list_pose_templates`呼出しを避ける指示
- 第2版でブラウザ、Companionの上限を120秒へ統一
- 第4版で実502診断のため一時的に300秒へ統一
- request ID、経過時間、Codex終了code、候補提出有無、伏字stderr要約を失敗responseと端末logへ追加
- 取消時の子プロセス停止、同時生成1件、重複要求429を維持

Codex CLI 0.145.0にはresume系機能がありますが、参加者間のsession ID所有、失効、文脈分離を安全に保証できないため、今回は`codex exec --ephemeral`を維持しました。速度だけを理由に別利用者の文脈を再利用しません。

## 検証状態

fake runnerでは、短縮prompt、template hint、3候補、取消、timeout、重複、schema拒否を自動検査しました。HTTPSページが同一ngrok originへ接続することもclient testで確認しました。

300秒への延長そのものはtokenを消費しませんが、従来なら停止していた時点より後もCodexが生成を続けた場合、その継続分は利用量になり得ます。86.9秒・exit code 0・候補未提出の実例はtimeoutではなく、MCP schema不足による候補validation拒否でした。完全schema追加後は、ユーザーのngrok OAuth環境で実Codex 3候補生成が成功しました。fake経路ではpath付き拒否、502診断、秘密値の伏字も検証済みです。第6版の人物左右修正後の候補品質は、次のユーザテストで再測定します。
