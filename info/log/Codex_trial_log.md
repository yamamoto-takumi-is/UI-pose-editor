## 1回目

- 左側四肢の崩れを、stroke内部点での接続判定、端点方向との不一致、固定順の貪欲割当へ分解した。両端のanchor距離で根元を正規化し、4肢を重複なしで一括割当する方式へ変更した。逆順の非対称fixtureが通常方向と同じ関節角・bend hintになることを確認した。
- 認識labelへ簡易矩形衝突判定を追加し、上下左右6候補から衝突数が最小の位置を選び、引出線を付けた。実ブラウザ画像`sketch-recognition-labels.png`で首・肩・股・肘膝・手足先を目視した。
- 左列をpreview＋LLM、中央をeditor、右列を拡大sketchへ変更し、01/02/03を削除した。tutorialは既存の領域IDを維持した。
- editor案内をzoom対象SVG外へ移し、canvas背景だけでselectionとpreviewを解除した。同一腕2回drag後の背景解除までE2Eへ追加した。
- 完成previewの腕・脚を関節で分断しない連続polyline、首を太線へ変更した。黒輪郭をtexture別の色edgeへ置き換え、濃いpattern、一定方向のhighlight、drop shadowを画面・保存SVG・exportへ統一した。
- 保存thumbnail clickはpreviewだけにし、「この候補を右に適用」で初めてhistory commitする形へ変更した。「プレビューを閉じる」は削除した。
- 実ngrokテストで観測されたHTTP 502を次回特定できるよう、browser/Companion上限を300秒へ揃えた。経過ms、exit code、候補提出有無、request ID、末尾8行・1200文字の伏字stderrをresponseと構造化terminal logへ追加した。
- 最終検査はlint、format、frontend/Companion typecheck、Vitest 29 files・143 tests、両build、Playwright Chromium 6 E2Eが成功した。1024px全体画像と認識label画像を目視確認した。

## 2回目

- Agent 1〜4へ所有範囲を分け、肩anchor、同一部位の再ドラッグ、スケッチ根元anchor、完成previewを並列修正した。共有契約、root設定、lockfileは変更していない。
- 同一腕を動かした後に再操作できない問題を実ブラウザで再現した。原因は選択・focus表示用CSSが透明な腕hit線を52から4 viewBox単位へ上書きしていたことであり、pointer状態ではなく描画とhit geometryのCSS競合だった。
- 選択表示をhandle groupのoutlineへ分離し、hit線の幅を常に維持した。pointer capture、preview、feedbackの終了処理も対称化した。同じ腕を2回ドラッグして2回UndoできるPlaywright回帰を、修正前の失敗と修正後の成功で確認した。
- 肩anchorを胴体高の8%下へ移し、左右対称、固定骨長、template適用をunit testで確認した。
- 胴体軸から首・左右肩・左右股を推定し、5 anchorをoverlayへ表示した。四肢根元をanchorへsnapし、離れた線には補完線と警告を出す。非対称fixtureで左右と屈曲方向を確認した。
- 完成previewの4腕区間を44 viewBox単位のtexture付きカプセルへ変更し、背景を`#eef1ed`へ変更した。画面、保存サムネイル、新規exportで表現を統一した。
- 最終検査はlint、format、frontend/Companion typecheck、Vitest 29 files・135 tests、両build、Playwright Chromium 6 E2Eが成功した。1024pxと1440pxの実画面を更新し、1024px画像を親が目視確認した。

## 3回目

- GitHub Pages方針を廃止し、localhost提出版とOAuth付きngrokユーザテスト版の2経路へ設計を更新した。
- Agent 1〜5へ所有パスを分けて再委任し、自然な初期姿勢、太い腕と胴体面回転、スケッチ整合、spotlight tutorial、rich texture、LLM応答改善を並列実装した。
- スケッチずれの原因を、横長表示時のSVG `xMidYMid meet`余白と、認識正規化座標をoverlayへ直接描いていたことに分離した。入力変換と逆変換を実装し、左右非対称fixtureで黒線・overlay・適用姿勢を照合した。
- tutorialの汎用dialog CSSがspotlight位置を上書きし得たため、既存dialog規則からtutorial dialogを除外した。
- ngrok版の初回統合監査で、既定client URLが参加者自身の`127.0.0.1`を指す問題を発見した。HTTPS配信時だけ同一originを使い、Vite開発時は従来loopbackを使う限定修正をAgent 5へ再委任した。
- ngrokは公式のTraffic Policyを一時JSONに生成し、OAuth後のメール完全一致allowlist以外を403にする。メール未指定ではPowerShellの必須引数検査で起動しない。
- CLI session再利用は速度改善候補だったが、session所有・失効・参加者間文脈分離を保証できないため不採用とした。短縮prompt、固定template hint、`--ephemeral`、120秒の統一上限を採用した。
- 最終時点でngrok CLI未導入、Codex未ログインのため実接続を捏造せず、script構文、必須引数拒否、fake runner、同一origin clientを自動検査した。
- 統合検査はlint、format、frontend/Companion typecheck、Vitest 29 files・123 tests、両build、Playwright Chromium 5 E2Eを実施した。1024pxと1440pxの実画面を更新した。

## 4回目

- 実Companionは86.9秒、Codex終了code 0で完了したが、`submit_pose_candidates`が`-32602 Invalid candidate`となり候補未提出だった。timeoutではなく、厳格なserver validationに対してMCP公開schemaとpromptの形式説明が不足していたことを根因とした。
- `submit_pose_candidates`へ完全なJSON Schema、正規提出例、候補番号・field path付きerrorを追加し、形式推測の反復と約3万token消費を抑える方針へ変更した。
- スケッチの右側overlayは関節位置を概ね認識できていたが、旧適用処理は手足先だけをtwo-bone IKへ渡し、肘・膝をbend符号にしか使っていなかった。認識した2本の骨方向を固定長へ順次投影する計算へ置き換えた。
- 前腕を105から125へ延長し、上腕115より少し長くした。固定長契約は維持する。
- preview描画順を四肢・首、胴体、頭へ変更した。
- 「記録を見る」と「終了」を分離し、未同意時の閲覧拒否、終了確認、暗い終端画面を追加した。
- tutorial 1/4・2/4をhighlight横へ配置し、3/4・4/4は従来の上下配置を維持した。
- 第5版統合後はlint、format check、root/Companion typecheck、Vitest 32 files・159 tests、frontend/Companion build、Playwright Chromium 7 E2Eが成功した。1024px screenshotで前腕比率、胴体前面、3列配置を目視確認した。
- 対話式ブラウザの接続先一覧が空だったため、追加の手動クリック確認は実施できなかった。Playwrightの実Chromium操作を検証根拠とし、実Codex/MCP再smokeと同様に未検証範囲を明記する。

## Phase 0：開始ゲート

- 一次資料 `info/課題情報.txt` と指定計画書を全文確認した。
- 課題文の「合計12自由度」と列挙内容（3 + 8 + 2 = 13スカラー）の不一致は、列挙された全変数を実装し、レポートで注記する方針を維持した。
- Git working tree は開始時点で clean。初期コミットは `dc99696`。
- `git 2.55.0.windows.3`、`node v24.18.0`、`npm 12.0.1`、`codex-cli 0.145.0` を確認した。
- PowerShell 実行ポリシーで `npm.ps1` と `codex.ps1` が拒否されたため、同一インストールの `npm.cmd` と `codex.cmd` を使用する。依存や権限設定は変更しない。
- `.codex/config.toml` と Agent 1〜5 の定義、最大同時実行設定を確認した。
- Chrome の通常ユーザープロファイルをコマンドから直接開く確認は sandbox 権限で失敗した。ブラウザ検証は分離された in-app browser を使う。

## Phase 1：基準スキャフォールド

- React、TypeScript、Vite、ESLint、Prettier、Vitest、Testing Library、Playwright の設定を作成した。
- GitHub Pages を想定して Vite の `base` を相対パスにした。外部公開は行わない。
- 共通計画に記載された共有型を `src/contracts/` に集約し、Agent 1〜5 が署名を変更しない公開契約とした。
- 各担当モジュールの公開 barrel、最小アプリ shell、共通 fixture、基準テストを作成した。
- sandbox 内の初回 `npm install` は外部取得待ちでタイムアウトした。権限承認後の同一コマンドで導入に成功し、再インストールは行っていない。
- Playwright Chromium は計画どおり一度だけ導入した。
- npm は開発依存を含めた監査で警告を表示したが、提出版へ含まれる本番依存の `npm audit --omit=dev` は脆弱性0件だった。破壊的な自動修正は行わない。
- sandbox 内では esbuild がワークスペース親の読取り制限により設定ファイル解決に失敗した。sandbox 外の同一テスト・buildは成功したため、コードではなく実行境界の問題と判断した。
- 基準検査：lint成功、format check成功、typecheck成功、Vitest 2件成功、production build成功。
- 計画上の基準commitと `baseline/contracts-v1` タグ作成は、main履歴を変更する操作として実行環境の承認審査に拒否された。回避操作は行わず、未コミットの基準差分を所有範囲で保護したまま並列実装へ進む。

## Phase 2：Agent 1〜5並列実装

- Agent 1へ姿勢モデル、FK、IK、制約、4テンプレートを委任。所有範囲は`src/core/`, `tests/core/`。固定寸法は胴体160×220、頭半径55、首35、骨盤100、上腕115、前腕105、大腿145、すね135を採用した。
- Agent 2へSVG直接操作、Pointer Events、キーボード、ゴースト、IK照準、制約表示、アクセシビリティを委任。所有範囲は`src/editor/`, `tests/editor/`。
- Agent 3へ複数ストローク入力、RDP、決定的な全身認識、曖昧性候補、認識overlayを委任。所有範囲は`src/sketch/`, `tests/sketch/`。
- Agent 4へUndo/Redo、保存履歴、リセット3択、候補tray、チュートリアル、同意制ログ、PNG/JPEG、完成previewを委任。所有範囲は`src/features/`, `tests/features/`, `public/textures/`。
- Agent 5へブラウザLLM欄、loopback Companion、限定MCP、Codex CLI runner、security testsを委任。所有範囲は`src/llm/`, `companion/`, `tests/companion/`。
- 全Agentへ共有契約・root設定・lockfile・commitの変更禁止、所有範囲外の変更禁止、親へは要約だけを返す条件を付けた。
- 担当検査はAgent 1が24件、Agent 2が21件、Agent 3が9件、Agent 4が8件、Agent 5が19件成功した。並列作業中の全体typecheck一時失敗は、作業途中の別担当ファイルが原因で、全員完了後には解消した。

## Phase 3：統合と限定修正

- 所有範囲監査で、Agent 1〜5による共有契約、root設定、lockfileへの無断変更がないことを確認した。
- Agent 5の生成endpointが共通契約の`POST /api/pose-candidates`ではなく`/generate`だった。Agent 5へ限定修正を1回委任し、client、server、tests、READMEを共通契約へ統一した。担当19 testsと両typecheckが成功した。
- `src/app/App.tsx`でpose履歴、直接操作、スケッチ、LLM、汎用候補tray、保存履歴、リセット、完成preview、画像出力、チュートリアル、ログ同意、session summaryを接続した。
- 候補previewは現在poseを履歴確定せず、`previewPose`と`highlightedParts`だけを変更する。適用ボタンで初めて1 transactionとして確定する。
- editorのCSSが`.module.css`なのにliteral class名で参照されていたため、通常CSSへ変更した。画像出力からゴースト、照準、ハンドル、statusを除外できるよう`data-editor-layer`境界を追加した。
- GitHub Pagesの相対baseでもローカルtextureを参照できるよう`import.meta.env.BASE_URL`を使用した。
- 最初の全検査でsubagent所有ファイル28件のPrettier差異を検出した。機械整形後、format checkは成功した。テストや型を緩めていない。
- 統合後は27 test files、85 tests、lint、format check、typecheck、production buildが成功した。

## Phase 4：ブラウザ・Companion検証

- Playwright Chromium E2Eで、キーボード編集、Undo有効化、保存履歴、リセット3択、任意チュートリアルを確認した。
- fake Companionをbrowser routeで接続し、自然言語から3候補を表示し、適用前はUndo不能、明示適用後だけUndo可能になることを確認した。
- 固定fixture相当の6ストロークを実ブラウザで描き、全身スケッチから候補が出て、明示適用後だけ履歴へ入ることを確認した。
- PNGとJPEGの実downloadを確認した。720px CSS viewportを1440px画面の200% zoom相当として検査し、横overflowがないことを確認した。
- 最初のスケッチE2Eは候補を常に3件と誤認して失敗した。仕様は「最大3件」であり、認識が明確な場合は1件が正しいため、1件以上という受け入れ条件へ修正して再実行し、4 E2Eすべて成功した。
- in-app browserの接続先一覧が空で利用できなかった。通常Chromeへ切り替えず、導入済みの分離Playwright Chromiumで1440×900と1024×768の実画面を取得し、目視で文字化け・重なり・主要操作の欠落がないことを確認した。
- Companion production bundle、`127.0.0.1:4317/health`、Codex認証、`dist/`同一origin配信を親が再検証した。
- Agent 5の実Codex smokeは認証、MCP handshake、`list_pose_templates`まで成功した。実3候補提出は必須60秒timeoutでHTTP 504となった。fake runnerによる候補提出は成功しているが、実候補生成は未検証として残す。

## Phase 5：課題適合性監査

- `info/課題情報.txt`を再読し、原文要件ごとの適合表を`report/課題適合性監査.md`へ作成した。
- 一次資料の必須実装要件は満たした。課題文の「合計12」と列挙した13スカラーの不一致は勝手に削らず、列挙優先の実装と注記を維持した。
- 共通設計の再監査で「制約を一時解除」だけが未接続と判明した。`docs/契約変更提案.md`へ後方互換の`constraintsEnabled?: boolean`を記録し、Agent 2へ限定修正を再委任した。
- 制約解除は通常関節上限だけを外し、有限値、角度±2π、座標安全上限を維持する。Agent 2のfocused testsは24件成功した。
- 2名のユーザテスト、動画、外部公開、3分発表、zip/LMS提出は今回の停止地点より後の人間作業であり、結果を捏造しない。

## Phase 6：レポートと最終検査

- 課題一次資料をレポート作成前に再読し、実装済みコードと一次資料だけを根拠に`report/レポートドラフト.md`を作成した。
- 1440×900と1024×768の実画面を図として挿入し、UI操作、Human-in-the-loop、FK/IK、制約、スケッチ認識、Companion/MCP安全境界、生成AIとユーザーの役割を記載した。
- ユーザテストは2名、最小説明、詳細説明後のクラーク博士・走行・四股という手順と空の結果表だけを作り、結果は未実施のままにした。
- 最終検査：lint成功、format check成功、typecheck成功、Vitest 27 files・88 tests成功、production build成功、Playwright Chromium E2E 4件成功、Companion typecheck/build成功。
- 本番依存のsecurity auditは脆弱性0件。秘密情報らしい値がsource・reportへ入っていないことを検索確認した。
- 外部deploy、push、ユーザテスト、動画撮影、最終提出は行っていない。

## 第6版 LLM候補表示と人物左右

- 完全MCP schema追加後、ユーザー再テストでスケッチ認識と実Codex 3候補生成が成功した。
- 実Codex候補は生成できたが、sticky候補trayがeditorとsketchを覆っていた。候補をworkspaceより前のdocument flowへ移し、3件を横一列、説明を最大2行にした。
- LLMが失敗・遅延・意図不一致になり得ることを、確認後適用の案内とともにオレンジ色で常時表示した。
- 走行候補の脚交差を調査し、`running` templateの左右股関節が胴体中心へ向く符号だったことを確認した。人物右腕＋人物左脚が前になる非対称templateへ変更した。
- Codex promptの正規例で`rightHand`を画面右へ置いており、「人物右＝画面左」という規約と矛盾していた。目標を画面左へ直し、MCP schema、tool説明、promptに左右規約を追加した。
- 統合後はlint、format check、root/Companion typecheck、Vitest 32 files・161 tests、frontend/Companion build、Playwright Chromium 7 E2Eが成功した。
- 第6版時点ではPlaywrightで3 cardがworkspace上部の同一行にあることを確認した。第7版で配置基準を更新したため、現在は中央editor直下の同一行・中央欄内への収まり・右sketch直下への配置を検査する。

## 第7版 候補欄の入力元別配置

- 第6版のworkspace上部候補trayは非重畳だったが、LLM入力欄との視線距離が長かった。LLM候補を中央editor直下、スケッチ候補を右sketch直下のgrid slotへ移した。
- 中央欄へ3候補と閉じるボタンを置いた初回案では、閉じるボタンの`white-space: nowrap`が幅を占有し、候補名が縦書き状になった。閉じる幅を固定し、各候補内を名称・説明・適用の縦積みに変更して3件を一列のまま判読可能にした。
- 複数警告を各々同じCSS grid-areaへ置いていたことが赤文字重複の原因だった。警告を1つのcontainerへまとめ、その中で縦方向に配置した。
- LLMとスケッチが同じ候補stateを共有するため、未選択候補が他入力で置換され得た。生成・認識の直前guardを追加し、別入力元がpendingなら実処理を呼ばずmodalで案内する設計にした。
- 記録同意の`pending`と`declined`を分け、未回答だけ最下部の同意ボタンへ誘導する文言へ変更した。
- focused unit 14件とPlaywrightのLLM／スケッチ候補経路を先に通し、実画面画像を目視確認してから全検査へ進めた。最終的にlint、format check、root/Companion typecheck、Vitest 32 files・163 tests、frontend/Companion build、Playwright Chromium 7 E2Eが成功した。

## ユーザーテスト後改善

- Mac Chromeで主要領域とLLM候補を同時に見渡しにくい観察を受け、header、余白、左列、editor/sketch canvas、候補カードを圧縮した。editorとsketchの外枠を同高にし、LLM候補表示中だけ主要行を追加圧縮する。
- 最上部をチュートリアル・記録閲覧・終了だけにし、Undo/Redo/reset/人形zoomをeditorへ、PNGを完成previewへ移した。JPEGと英語小見出しを削除した。
- キーボード編集を廃止し、頭の円全体hit、肘膝から上腕/太もも操作、最後に選んだ部位の最前面化を実装した。通常可動域を外し、安全上限だけ残した。
- スケッチ候補trayを常設適用ボタンへ置換した。hover/focusは一時preview、clickだけ履歴確定とした。
- 起動時同意modalへ変更し、回答前は背面操作を遮断、自然言語本文記録を初期選択した。
- 初回の1024px画像では左列の下部が内部で見切れたため、左列の文字・preview・余白をもう一段圧縮し、機能を残したまま再撮影した。
- 最終検査はlint、format check、root/Companion typecheck、Vitest 33 files・174 tests、frontend/Companion build、Playwright Chromium 7 E2Eが成功した。

## 第9版 最終表示調整

- 「全体表示」を削除し、editor statusを枠なしでcanvas下へ移した。
- 左列をeditorの固定高から切り離した。保存姿勢1件を追加した1024×768 E2EでpreviewとLLMの`scrollHeight <= clientHeight`を確認した。
- 終了画面のgrid 2行が画面高へ分散していたためflex中央配置へ変え、2文間を16px以下で検査した。