# Android · Material の canonical layouts をタスクから選ぶ

Android の canonical layouts には list-detail、feed、supporting pane がある。項目を選んでその詳細を読むなら list-detail。多数の候補を眺めて探すなら feed。主作業を続けながら補足やツールを参照するなら supporting pane。ウィンドウが広いという理由だけで常に一覧を足すと、作業の関係を誤って伝える。

**設計例**　録音を探して再生する画面では、一覧の選択が詳細を決める。一方、波形を編集中にマーカーを確認する場合、波形が主作業で、マーカーは supporting pane。後者の画面で横幅が減ったらマーカーを一時表示にして、再生位置と選択範囲は中央に維持する。

**端末と戻る操作**　幅の判定には現在のアプリウィンドウを使う。折り畳みや分割画面の切替中にも選択ID・編集中の値を維持する。システムの Back で補助面を閉じるのか、詳細から一覧に戻るのかを表示状態ごとに決める。

**確認**　詳細を開いてから展開・折り畳み・システム Back を順番に試す。未保存の変更、スクロール位置、TalkBackの読み順を追う。ヒンジがある端末では主要操作が分断されていないかも確認する。

[Android Developers · Canonical layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts) · [Adaptive do's and don'ts](https://developer.android.com/develop/adaptive-apps/guides/adaptive-dos-and-donts)
