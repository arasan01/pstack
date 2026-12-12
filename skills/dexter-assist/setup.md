# Dexter でマウス操作を補助する

「テスト用キャンバスの青いカードを右の枠に移して、位置を確認して」と依頼できます。Dexter の名前は省略できます。

Computer Use では、同じ端末の画面上で標準機能では扱いにくいマウス操作だけを Dexter が補助します。事前に MCP を有効にし、その端末の画面全体を指定の推論先に送ることに同意している場合に限ります。stack の通常の導入では MCP の登録や画面取得は行いません。

| 操作する画面 | クライアント |
| --- | --- |
| macOS | [公式 Dexter MCP](https://github.com/Steelman-Labs/dexter) |
| Windows 10/11 | 実験版の stack-dexter。通常権限の対話セッションで単一画面を使用。実機未検証 |
| Linux X11 | 実験版の stack-dexter。単一画面と XTEST が必要 |
| Linux Wayland | 実験版。RemoteDesktop と ScreenCast の両ポータル、PipeWire が必要。実機未検証 |
| ヘッドレス環境、クラウド上の ChatGPT Work | 対象外。ホストの標準機能を使用 |

## Windows と Linux

[公式リポジトリ](https://github.com/Steelman-Labs/dexter#running-the-server)に従い、推論サーバーを起動します。Linux の CUDA 環境では公式リポジトリの server ディレクトリで次のコマンドを実行します。Windows では公式の CUDA 版 PyTorch の手順も確認してください。

```sh
uv sync
uv run dexter-server serve --host 127.0.0.1 --port 8765 --device cuda:0
```

画面側の [bridge.py](scripts/bridge.py) は [公式の通信ライブラリ](https://github.com/Steelman-Labs/dexter/tree/959f53a545d23359ad28ee374ba9b7fcd1718692/interfaces)を使います。Windows の識別値が未定義のため、通信時は linux として接続し、パッケージ名に Windows を明記します。このリビジョンのサーバーでは識別値をログに使います。

画面側に Git と uv を用意し、信頼する固定の場所に stack をチェックアウトします。初回の uv 起動で依存パッケージを取得します。次の例では bridge.py のパスを絶対パスに置き換えてください。Windows でも C:/src/stack のように書けます。既存の同名設定があれば重複登録せず、ほかの設定を残してください。

### Wayland での追加準備

[RemoteDesktop](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.RemoteDesktop.html) のポインター入力と [ScreenCast](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.ScreenCast.html) の両方に対応したデスクトップで、同じログインセッションから起動します。画面共有だけに対応する環境では操作できません。XWayland があっても X11 に切り替えません。

Debian 系では Python 3.11 以上のシステム Python と python3-gi、gir1.2-gstreamer-1.0、gstreamer1.0-pipewire、gstreamer1.0-plugins-base を用意します。stack のルートで次を実行して、システムの GI バインディングを読み込める専用環境を作ります。

```sh
venv="$HOME/.local/share/stack/dexter-wayland"
uv venv --python /usr/bin/python3 --system-site-packages "$venv"
uv pip install --python "$venv/bin/python" -r skills/dexter-assist/scripts/bridge.py
```

下の Codex と OMP の例で command をこの環境の Python の絶対パス（例 `/home/me/.local/share/stack/dexter-wayland/bin/python`）に変更し、args は `["/home/me/stack/skills/dexter-assist/scripts/bridge.py"]` にします。uv run は別の環境を作るため使いません。

- 操作のたびに、OS のダイアログでモニターを1台選び、ポインター操作を許可します。共有を停止できる場所を先に確認してください。永続的な許可は要求しません。
- 現在のカーソル位置を取得できないため、接続時に選択した画面の中央へ移動します。その後は最後に送った位置を使います。ホバーで表示が変わる画面には注意してください。
- **中断するにはデスクトップ側で共有を停止します。** Esc や手動のマウス移動は検出できません。操作中は画面を見守り、無人では使わないでください。拒否された場合や論理サイズが取得できない場合は操作を中止します。

### ChatGPT デスクトップのローカル Codex または Codex CLI

ローカル stdio MCP を許可した環境で、Codex の config.toml に追加します。

```toml
[mcp_servers.stack_dexter]
command = "uv"
args = ["run", "--script", "C:/src/stack/skills/dexter-assist/scripts/bridge.py"]
```

### Oh My Pi

[使用中のプロファイル](https://github.com/can1357/oh-my-pi/blob/main/docs/mcp-config.md) の mcp.json に追加します。既定では ~/.omp/agent/mcp.json です。

```json
{
  "mcpServers": {
    "stack_dexter": {
      "platforms": ["win32", "linux"],
      "command": "uv",
      "args": ["run", "--script", "/home/me/stack/skills/dexter-assist/scripts/bridge.py"]
    }
  }
}
```

### 動作確認と停止

1. 再起動して MCP 一覧に dexter_pointer があることを確認します。デスクトップアプリで uv が見つからない場合は command に絶対パスを使います。
2. 画面全体が推論先に送られます。機密情報を閉じ、信頼するサーバーだけを 127.0.0.1:8765 で使用してください。別 PC の GPU を使う場合は、接続先を確認した暗号化トンネルでこのポートに転送します。
3. 操作ごとの承認を有効にし、テスト用の画面で試します。操作中はマウスから手を離してください。Wayland では共有を停止します。Windows と X11 では Esc を押し続けるかポインターを動かすと、次の入力チェックで停止します。通信待ちには遅延があります。開通待ちは最長約20秒、ジェスチャーは8秒を目安に打ち切ります。
4. ツールの終了後にホスト側で結果を確認します。二重操作を避けるため、同じ端末のブリッジ同士はローカル TCP 18765 番を排他用に確保します。待ち受けはしません。他の操作ツールとは同時に使わないでください。
5. 無効化するには追加した stack_dexter の設定だけを削除して再起動します。推論サーバーは別途停止してください。

## macOS

Codex では公式の手順で `codex plugin marketplace add Steelman-Labs/dexter`、続いて `codex plugin add dexter@dexter` を実行します。OMP では公式リポジトリをチェックアウトし、次の設定を使用中の mcp.json に統合します。公式ランチャーは初回に練習ページを開き、uv と依存パッケージを取得します。

```json
{
  "mcpServers": {
    "dexter": {
      "platforms": ["darwin"],
      "command": "sh",
      "args": ["/Users/me/dexter/plugin/bin/run-dexter-mcp.sh", "/Users/me/.local/share/dexter", "/Users/me/dexter/plugin"],
      "env": {"DEXTER_SERVER_URL": "ws://127.0.0.1:8765/ws"}
    }
  }
}
```

この OMP 設定では推論サーバーを別途起動します。Apple Silicon では公式の MLX 手順も使えます。画面収録とアクセシビリティの許可は、対象のアプリと送信先を確認してから付与してください。
