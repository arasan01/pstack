# stack の導入と更新

旧版の `pstack@pstack` を使っている場合は、旧版を無効にしてから `stack@arasan01` を新しく導入してください。同じスキルが重複するため、両方を同時に有効にしないでください。`AGENTS.md` などに書いた `poteto-mode` と `poteto-help` は、それぞれ `arasan01-mode` と `arasan01-help` に置き換えます。OMP の `ttsr.disabledRules` で旧ルールを無効にしていた場合も、項目名を `arasan01-mode` に変更してください。Codex では新しいプラグインのフックを改めて確認します。

[ChatGPT Work](#chatgpt-work) では GitHub Releases の ZIP を使います。[Codex CLI](#codex-cli) と [ChatGPT デスクトップの Codex](#chatgpt-デスクトップの-codex) では GitHub から同じプラグインを導入できます。[Oh My Pi（OMP）](#omp-に-stack-だけを導入する) でも同じスキルを使えます。使う環境の手順だけを選んでください。

[Dexter によるマウス操作の補助](../../dexter-assist/setup.md)は任意です。通常の導入・更新では設定しません。

## ChatGPT Work

初回も更新時も [GitHub Releases](https://github.com/arasan01/stack/releases) の **Assets** から `stack-<バージョン>.zip` をダウンロードします。たとえばタグが `v1.2.0` なら `stack-1.2.0.zip` を選びます。**Source code (zip)** はリポジトリ全体のアーカイブです。アップロードには使いません。

ZIP は展開せずに使います。導入先に合わせて操作を選んでください。

- 個人で使う場合はブラウザで ChatGPT の **Plugins** を開き、**Add ZIP file** から ZIP を選びます。
- 管理者がワークスペースに配布する場合は [Admin console](https://admin.openai.com/) で対象のワークスペースを選び、**Plugins** → **Add** → **Upload plugin** から ZIP をアップロードします。
- 更新時は導入済みの **stack** の詳細を開き、**Upload new version** から新しい ZIP を選びます。

導入や更新が終わったら、Work の新しい会話で **stack** を選び、「arasan01-help で使えるスキルを教えて」と依頼して確認します。

ZIP で導入したプラグインは GitHub Releases に新版が出ても自動では更新されません。アップロードの項目が見つからないときは、[必要な権限](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)を確認してください。管理者が GitHub から同期している場合は、ZIP を重ねて導入せずに[同期機能](https://help.openai.com/en/articles/20001504-importing-and-syncing-plugin-marketplaces-from-github)で更新します。

Work では Codex の `SessionStart` フックは動きません。必要なスキルは依頼文で指定してください。ローカルコマンドに依存する手順は、そのコマンドを実行できる環境で使います。

## README の依頼を受けたら

この手順は ChatGPT デスクトップの Codex、Codex CLI、OMP で共通です。依頼を受けた環境だけを対象に、説明で終わらず導入と確認まで進めます。stack だけを頼まれた場合は、下の環境別の手順だけを使います。

1. 最初に「AWS のツールも使いますか？　①今回は不要　②AWS の設計・構築・運用に使う　③それに加えてスタートアップ向けの構成や費用も相談したい」と聞き、回答を待ちます。②は `aws-core`、③は `aws-core` と `aws-startup-advisor` です。個別に指定された場合は指定を優先します。①、未回答、取り消しの場合は AWS の登録・導入・更新・削除をせず、既存の AWS 設定も変更しません。
2. ChatGPT デスクトップの Codex と Codex CLI では、AWS の質問と合わせて[定期更新の希望](#github-からの定期更新)も聞きます。下の環境別の手順で `stack@arasan01` を導入・更新し、同じリポジトリの [外部ツール一覧](https://github.com/arasan01/stack/blob/main/docs/awesome-other-plugins.md) に従って `yomiyasu`、`imozuru`、`imogui` と選ばれた AWS プラグインだけを導入・更新します。登録元が違う同名のツールや、手元で変更されたファイルは上書きしません。
3. OMP は現在のプロファイルのユーザースコープを使い、`config.yml` は置き換えません。Codex では OMP の設定やコマンドを使いません。認証、フックの信頼、システムツールの追加、再起動は本人に任せます。
4. `arasan01-help`、`arasan01-mode` と外部スキルが利用できるか、下の手順と外部ツール一覧に沿って確認します。新規導入、更新、変更なし、見送り、失敗を分けて報告します。新しいセッションや手動操作が必要なら、未確認の項目と次に行う操作を伝えます。

## Codex CLI

1. `codex plugin marketplace list` で登録元を確認します。未登録なら、ターミナルで `codex plugin marketplace add arasan01/stack --ref main` を実行します。同名の登録が別の配布元を指していたら、上書きせずに登録元を確認してください。
2. Codex の `/plugins` で **arasan01** マーケットプレイスの **stack** をインストールします。`codex plugin add` が使える版なら、代わりにターミナルで `codex plugin add stack@arasan01` を実行できます。
3. 新しいセッションを開きます。[自動で使う場合](#codex-で自動で使う場合)はフックの信頼設定も確認します。

更新時は `codex plugin marketplace upgrade arasan01` で Git からマーケットプレイスの情報を更新します。これだけでは導入済みの版を確認できません。`/plugins` で stack の更新があれば適用し、新しいセッションを開いてください。

## ChatGPT デスクトップの Codex

各自の Codex プロファイルに `stack@arasan01` をプライベートプラグインとして導入します。公開申請やワークスペース全体への配布はしません。GitHub のリポジトリが非公開の場合は、各自のアカウントに読み取り権限が必要です。

同じプロファイルで Codex CLI を使える場合は、[CLI 手順](#codex-cli)で GitHub の `main` を直接登録します。デスクトップのプラグイン管理画面で個人用の Git ソースを追加できる場合は `https://github.com/arasan01/stack` を指定しても構いません。両方で登録する必要はありません。ローカルフォルダから追加する場合は、次の操作を本人に案内してください。

1. [stack](https://github.com/arasan01/stack) を手元に用意します。Codex のプラグイン管理画面でローカルマーケットプレイスを追加し、`.agents/plugins/marketplace.json` が入っているリポジトリのルートを選びます。`skills/` 単体は選びません。
2. **arasan01** マーケットプレイスから **stack** をインストールし、新しい Codex セッションを開きます。

## GitHub からの定期更新

「stack の更新を週1回確認しますか？　更新があれば通知だけにするか、適用まで任せるかを選べます。手動更新でも構いません」と聞きます。定期実行を希望した場合は曜日・時刻・タイムゾーンも確認します。手動・未回答なら新しい定期処理は作りません。既存の設定は変更の依頼がない限り残します。

各自の端末で GitHub と対象の Codex プロファイルにアクセスできる定期実行機能を使います。同じ処理があれば重複登録しません。次の手順をその場で一度確認し、登録後は実行頻度、次回の予定、更新の範囲を報告します。定期実行できない環境では、以下を手動で行うよう案内します。個人用の導入では、[管理者向けの GitHub 同期](https://learn.chatgpt.com/docs/enterprise/plugin-management)は前提にしません。

1. `arasan01/stack` の `main` にある `VERSION` と、プラグイン管理画面の導入済みの版を比較します。通知だけなら差分を伝えて終了します。更新がない場合や、版・配布元を確認できない場合は変更しません。
2. 適用を任されていて新しい版がある場合だけ、Git 登録なら `codex plugin marketplace upgrade arasan01`、デスクトップで登録した場合はその配布元の更新操作を使います。ローカルフォルダなら、登録先が公式リポジトリの `main` で未コミットの変更がないことを確認し、そのフォルダで `git pull --ff-only origin main` を実行します。
3. 配布元の更新だけでは導入済みの版が変わらないことがあります。`/plugins` またはプラグイン管理画面で **stack** の更新を適用し、管理画面か `codex plugin list --marketplace arasan01` で版を再確認します。画面操作が必要なら本人に依頼し、適用済みとは報告しません。新しいセッションで `stack:arasan01-help` が使えるか確認します。

定期更新の対象は stack だけです。外部スキルと AWS は、次にセットアップを依頼されたときに更新します。フックの信頼設定は自動で変更しません。

## Codex で自動で使う場合

プラグインの導入とフックの信頼は別です。CLI では `/hooks`、デスクトップでは利用できるフックの管理画面で、stack の `SessionStart` の実行内容を確認してください。信頼できる場合のみ許可し、新しいセッションを開きます。

Windows では標準の Windows PowerShell（`powershell.exe`）を使うため、フックの実行に Git Bash や WSL は不要です。更新後にフックが未信頼に戻った場合は、変更内容を確認してから再度許可してください。

`hooks/hooks.json` で指定したフックは、セッション開始時に「`skill:arasan01-mode` を読み、UI の作業では `skill:human-interface-design` も読む」という指示を渡します。フック自体は設定や `AGENTS.md` を書き換えません。モデル、ツール、承認の条件は Codex 側で決まります。

フックを使わない場合は、依頼ごとに「stack の skill:arasan01-mode を使って」と指定できます。プロジェクトで毎回使いたい場合だけ、既存の `AGENTS.md` を残して次の文を追記し、新しいセッションを開いてください。

```text
作業前に stack の skill:arasan01-mode を読んでください。UI の設計、実装、レビューでは skill:human-interface-design も読んでください。
```

[最初の相談例](recipes.md#最初の相談と作業依頼)で、相談と作業依頼の違いを確認できます。内部スキルが一覧に見えても異常ではありません。`agents/openai.yaml` の `allow_implicit_invocation: false` は自動選択を止める指定で、非表示にする指定ではありません。

## OMP に stack だけを導入する

OMP が起動し、モデルと会話できるプロファイルで作業してください。

```sh
omp plugin marketplace add arasan01/stack
omp plugin install --scope user stack@arasan01
```

マーケットプレイスを登録済みなら `omp plugin marketplace list` で登録元を確認し、同じ登録元なら `add` を省きます。stack も導入済みなら、再インストールせず下の更新手順を使います。導入後は `omp plugin list` と `omp read skill://arasan01-help` で、使いたいプロファイルから読み込めるか確認します。

[最初の相談例](recipes.md#最初の相談と作業依頼)では、相談から作業依頼までの流れを紹介しています。

## OMP で stack だけを更新する

```sh
omp plugin marketplace update arasan01
omp plugin upgrade --scope user --dry-run stack@arasan01
```

新しい版に更新できる場合は、2つ目のコマンドから `--dry-run` を外して実行します。`omp plugin list` で導入済みの版を確認します。

## OMP のルールと依存ツール

特定のルールだけを無効にするには、対象の設定の `ttsr.disabledRules` に `personality`、`tool-routing`、`arasan01-mode`、`nuclear-review` のうち不要な名前だけを追加します。既存の項目は残してください。`personality` ルールと OMP の同名の設定は別です。`--no-rules` はほかのルールもすべて無効にします。

プロバイダーの認証は別途行い、`omp models --json` で利用できるモデルを確認します。PR の監視や公開には GitHub CLI の認証（`gh auth login`）、同梱の `watch-pr` スクリプトには Bun が必要です。これらのツールは使う作業に合わせて用意します。

## OMP に環境全体のセットアップと更新を依頼する

ここからは、README のセットアップに加えて [arasan01 のベース設定](https://github.com/arasan01/stack/blob/main/config.yml)も使いたい場合だけの手順です。適用すると、現在のモデル、サブエージェント、自動更新などの設定が置き換わります。README の依頼だけでは適用しません。

環境全体を揃えたい場合は、対象のプロファイルで OMP を開き、次の依頼を送ります。初回と更新で同じ文を使えます。

```text
今開いている OMP を、このセッションから https://github.com/arasan01/stack に沿ってセットアップしてください。導入済みのものは更新してください。手順の説明だけで終わらず、実行できる操作は自分で実行してください。

1. 現在の OMP プロファイルを確認し、同じプロファイルで全コマンドを実行する。
   `omp config path` が示すエージェントディレクトリを確認し、その中の `config.yml` を対象にする。プロジェクト設定や起動時のオーバーレイは変更しない。
   対象を特定できない場合や、既存の対象が通常ファイルでない場合は設定を変更しない。シンボリックリンクはたどらない。
2. https://github.com/arasan01/stack/blob/main/skills/arasan01-help/references/setup.md の「README の依頼を受けたら」に従い、AWS の希望を聞いて、標準のツールと選ばれたものだけを導入・更新する。
3. 同じ公式リポジトリの最新版の `config.yml` を取得する。取得できなければ古い設定で代用しない。
4. リポジトリの `config.yml` と、適用先の `config.yml` のキーと値をローカルで比較する。既存設定とのマージは行わない。
   `config.yml` がまだなければ、新規作成として扱う。
   内容が同じ場合や、既存ファイルを読み取れず差分を確認できない場合は書き換えない。
   既存のキー・値・コメントを失う場合や、自動更新・権限・同意に関わる設定が変わる場合は、対象パス、追加・変更・削除するキーと影響を示す。
   `ask` で上書きの明示承認を取り、承認を既定の選択肢にしない。秘密値や未加工の差分はチャットやログに出さない。
   却下・取消・未回答の場合は設定を変更しない。`ask` が使えなければ、チャットで明示承認を得るまで設定を変更しない。
5. 設定を適用する場合は、作業中に対象ファイルが変わっていないことを確かめる。
   既存ファイルがあれば、本人だけが読める日時付きバックアップを新規作成する。
   リポジトリの `config.yml` を適用先と同じディレクトリの一時ファイルに書き出す。YAML を検証してから、対象ファイルを原子的に置き換える。
   プロジェクト設定やオーバーレイの影響がない状態で `omp config get task.maxConcurrency --json` と `omp config get personality --json` を実行し、リポジトリの設定と一致することを確認する。
   読み込みに失敗したら、自分が書いたファイルが変更されていないことを確認してから復元する。
   読み込みに失敗し、元ファイルがなかった場合は、自分が作成したファイルがその後変更されていなければ取り除く。
6. `omp plugin marketplace list` と `omp plugin list` で登録・導入・更新結果を、`omp models --json` で設定済みモデルの利用可否を確認する。
   新規導入、更新、変更なし、失敗を分け、適用した設定パス、バックアップ先、残っている作業を報告する。
   認証、システム依存の導入、現在の OMP の再起動は勝手に行わない。
```
