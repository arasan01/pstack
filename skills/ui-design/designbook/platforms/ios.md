# iOS · 目的地と操作を分ける

音声ライブラリの iPhone 版を例にする。「ライブラリ」「録音履歴」は何度も往復する場所なのでタブの候補。「録音開始」は現在位置を変えずに状態を変えるコマンド。「録音」をタブに置くなら、タップで開く録音画面と、その画面で押す開始ボタンを区別する。

1. 片手でたどる順序を、ライブラリ → 録音一覧 → 録音詳細として書く。幅が限られる状態では、各段階にタイトルと標準の戻る経路を持たせる。前画面に戻ったときの選択とスクロール位置を決める。
2. 詳細から名前を変更するときは、編集対象が見える状態で入力を始める。シートを使う場合は、確定・キャンセル・下方向へのスワイプが未保存の入力に与える結果を決める。
3. Dynamic Type でタイトルと時間表示が衝突したら、補助情報を次の行へ送る。操作対象の見た目が小さくても周辺にタップ領域を確保する。VoiceOverで行の名前・長さ・選択状態を識別できるようにする。

**確認**　大きな文字で長い日本語タイトルを開き、名前を編集中にキーボードを表示する。確定に到達でき、戻ると元の録音が見つかるか。タブ切替だけで録音が始まったら操作の割り当てを見直す。

[Apple HIG · Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) · [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) · [Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
