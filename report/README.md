# Pose Canvas 実行・ユーザテスト・提出準備

## 1. いちばん簡単な提出用起動（LLMなし）

必要なのは Node.js 20以上とChromeです。初回だけプロジェクト直下で `npm.cmd install` を実行します。その後は次のファイルをダブルクリックします。

```text
scripts\run-local.cmd
```

自動でChromeが開かない場合は、画面に表示された `http://127.0.0.1:4173/` をChromeへ貼り付けます。終了は起動した黒い画面で `Ctrl+C` です。このモードではLLM欄は未接続ですが、直接編集、スケッチ、候補確認、履歴、PNG保存は使えます。

## 2. リモート・ユーザテスト（LLMあり・ngrok HTTPS）

### 初回だけ行う準備

1. PCへngrokをインストールし、PowerShellで `ngrok version` が通ることを確認する。
2. PCのブラウザでngrok Dashboardへログインし、表示されたauthtokenを次のコマンドでPCへ登録する。

   ```powershell
   ngrok config add-authtoken <Dashboardに表示された値>
   ```

3. Codex CLIをインストールし、`codex login` を実行する。`codex login status` でログイン済みと確認する。
4. 初回だけ `npm.cmd install` と `npm.cmd --prefix companion install` を実行する。

ngrokのWindows導入とauthtokenは公式の [Windows installation](https://ngrok.com/download/windows) と [Agent CLI quickstart](https://ngrok.com/docs/getting-started?os=windows) を参照します。authtokenをチャット、README、Gitへ貼り付けないでください。

### テスト当日

参加者がGoogleログインに使うメールアドレスを指定し、プロジェクト直下で次を実行します。

```powershell
.\scripts\run-user-test-ngrok.cmd -AllowedEmail "participant@example.com"
```

複数人を許可する場合は次の形式です。

```powershell
.\scripts\run-user-test-ngrok.cmd -AllowedEmail "person-a@example.com","person-b@example.com"
```

表示された `https://...ngrok...` のURLだけを参加者へ送ります。許可メールでGoogle OAuthを通過した参加者だけがアクセスできます。Google以外を使う場合だけ、例として `-OAuthProvider microsoft` を追加します。

テスト終了後は、起動画面で `Ctrl+C` を押します。これにより、このスクリプトが起動したCompanionとngrokだけを停止し、一時的なメール許可ポリシーを削除します。URLは再利用しません。

## 3. よくある停止理由

- `ngrok CLI was not found`：PCへngrokをインストールし、PowerShellを開き直す。
- authtoken関連のエラー：PCのngrok Dashboardから `ngrok config add-authtoken ...` をやり直す。
- `Codex Companion未接続`：`codex login status` と `npm.cmd --prefix companion run build` を確認する。
- 参加者が403になる：起動時の `-AllowedEmail` と、参加者がOAuthで選んだメールが完全一致しているか確認する。
- 生成が遅い：診断用上限は最大300秒。候補生成中は重複要求を送らず、必要なら取消して再度1回だけ試す。
- HTTP 502/504：画面のrequest ID、経過秒、終了コード、候補提出有無、診断要約と、起動した端末の`generation-failed` JSONを控える。`Invalid candidate`の場合はfield pathも控える。現版は完全なMCP schemaと正規例を公開するため、形式推測による再試行を抑制する。Bearer値、メール、token queryは自動で伏字になる。
- 人物左右が逆に見える：人物左は正面表示の画面右、人物右は画面左である。候補は必ず横一列のcardで確認してから適用する。
- 候補が未選択というdialog：LLM候補を「適用」または「閉じる」で処理してからスケッチ認識を行う。スケッチ認識後は「適用する」で確定してからLLM生成へ進む。
- 起動時の記録確認：暗転した初期画面で「同意する」または「記録しない」を選ぶまで操作できない。自然言語本文の記録は初期状態で選択済みである。不同意後は記録を閲覧できない。

## 4. 提出前にユーザーが行うこと

1. 情報系以外を優先した2名へユーザテストを行い、観察・時間・主観評価を記録する。
2. `report/レポートドラフト.md` の `[人間作業待ち]` を実測結果で埋める。
3. 約10秒の動作動画を撮影し、レポートへファイル名またはURLを書く。
4. `report/README.md`、インターフェイス説明、LLM指示内容、ユーザテスト結果、レポート、ソースコード、実行スクリプトを確認する。
5. 不要な `node_modules`、一時ログ、認証情報を含めずにzip化し、LMSへ提出する。
6. 3分以内の発表用に、ローカルデモまたは動画を準備する。

GitHub Pagesや恒久公開URLは提出方式に含めません。ngrok URLはユーザテスト中だけ有効な一時URLです。
