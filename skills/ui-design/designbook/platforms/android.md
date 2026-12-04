# Android · Material の canonical layouts をタスクから選ぶ

Android の canonical layouts には list-detail、feed、supporting pane がある。項目を選んでその詳細を読むなら list-detail。多数の候補を眺めて探すなら feed。主作業を続けながら補足やツールを参照するなら supporting pane。ウィンドウが広いという理由だけで常に一覧を足すと、作業の関係を誤って伝える。

**設計例**　録音を探して再生する画面では、一覧の選択が詳細を決める。一方、波形を編集中にマーカーを確認する場合、波形が主作業で、マーカーは supporting pane。後者の画面で横幅が減ったらマーカーを一時表示にして、再生位置と選択範囲は中央に維持する。

**端末と戻る操作**　幅の判定には現在のアプリウィンドウを使う。折り畳みや分割画面の切替中にも選択ID・編集中の値を維持する。システムの Back で補助面を閉じるのか、詳細から一覧に戻るのかを表示状態ごとに決める。

**確認**　詳細を開いてから展開・折り畳み・システム Back を順番に試す。未保存の変更、スクロール位置、TalkBackの読み順を追う。ヒンジがある端末では主要操作が分断されていないかも確認する。

[Android Developers · Canonical layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts) · [Adaptive do's and don'ts](https://developer.android.com/develop/adaptive-apps/guides/adaptive-dos-and-donts)

## Fold のヒンジを幅から引くだけでは足りない

作例として、横幅 720 dp のウィンドウが中央のヒンジで左右 350 dp と 350 dp に分かれ、間の 20 dp は表示に使えないとする。波形編集には読める時間軸とハンドルを含め最低 400 dp、マーカー一覧には 240 dp が必要という試作結果がある。合計 640 < 700 でも、波形を片側には置けない。全体幅だけで2ペインを選ぶと、編集点がヒンジに重なる。

ヒンジの bounds、向き、isSeparating、occlusionType を見て実際の連続領域を求める。分離する折り目と画素を隠すヒンジでは配置条件が違う。上の条件なら、波形の時間範囲を縮めて片側で精密編集できるかを先に試し、成立しなければ編集ビュー自体を再構成する。画面回転や平坦な単一面に戻ったら同じ選択範囲から再表示する。[AndroidX FoldingFeature](https://developer.android.com/reference/androidx/window/layout/FoldingFeature)

**比較する試作**　A は同時表示を優先して縮小した波形、B はマーカー一覧を閉じて選択点を中心に拡大した波形。既知の2点から正しい方を選び、指定時刻に移す。完了時間に加えて、誤ったマーカーの移動回数と一覧へ戻る回数を比較する。折り目があるだけで常に同じレイアウトを強制しない。
