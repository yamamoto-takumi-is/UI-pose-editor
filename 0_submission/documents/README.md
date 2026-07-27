# Pose Canvas 実行・ユーザテスト方法

## 1. 提出用（LLMなし）

必要なのは Node.js 20以上とChromeです。初回だけプロジェクト直下で `npm.cmd install` を実行します。その後は次のファイルをダブルクリックします。

```text
scripts\run-local.cmd
```

自動でChromeが開かない場合は、画面に表示された `http://127.0.0.1:4173/` をChromeへ貼り付けます。終了は起動した黒い画面で `Ctrl+C` です。このモードではLLM欄は未接続ですが、直接編集、スケッチ、候補確認、履歴、PNG保存は使えます。

## 2. ユーザテスト（LLMあり・ngrok HTTPS）

### 初回だけ行う準備

1. PCへngrokをインストールし、PowerShellで `ngrok version` が通ることを確認する。
2. PCのブラウザでngrok Dashboardへログインし、表示されたauthtokenを次のコマンドでPCへ登録する。

   ```powershell
   ngrok config add-authtoken <Dashboardに表示された値>
   ```

3. Codex CLIをインストールし、`codex login` を実行する。`codex login status` でログイン済みと確認する。
4. 初回だけ `npm.cmd install` と `npm.cmd --prefix companion install` を実行する。

ngrokのWindows導入とauthtokenは公式の [Windows installation](https://ngrok.com/download/windows) と [Agent CLI quickstart](https://ngrok.com/docs/getting-started?os=windows) を参照します。

### テスト当日

参加者がGoogleログインに使うメールアドレスを指定し、プロジェクト直下で次を実行します。

```powershell
.\scripts\run-user-test-ngrok.cmd -AllowedEmail "participant@example.com"
```

表示された `https://...ngrok...` のURLだけを参加者へ送ります。許可メールでGoogle OAuthを通過した参加者だけがアクセスできます。

テスト終了後は、起動画面で `Ctrl+C` を押します。
