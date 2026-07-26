# Pose Canvas — 最短起動手順

必要なものは Node.js 20 以上です。最初の1回だけ、プロジェクト直下で次を実行します。

```powershell
npm.cmd install
npm.cmd --prefix companion install
```

## 提出・ローカル確認（LLMなし）

`scripts\run-local.cmd` をダブルクリックします。表示された `http://127.0.0.1:4173/` をChromeで開いてください。通常は自動でブラウザも開きます。終了は起動した画面で `Ctrl+C` です。

## リモート・ユーザーテスト（LLMあり）

先に ngrok と Codex CLI の初回設定が必要です。設定後は、参加者のGoogleアカウントのメールを指定して次を実行します。

```powershell
.\scripts\run-user-test-ngrok.ps1 -AllowedEmail participant@example.com
```

表示された `https://...ngrok...` のURLだけを参加者へ送ります。許可したGoogleアカウントでOAuthログインした参加者だけが開けます。テスト終了後は `Ctrl+C` で閉じ、URLを無効にしてください。

詳しい初回設定と提出物の説明は [report/README.md](report/README.md) を参照してください。
