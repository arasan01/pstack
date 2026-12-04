# 書籍から設計に持ち込む判断

各行の「主題」は書籍の考え方の要約。「使い方」と「試す」はこのスキルでの応用例。

| 書籍と主題 | 使い方 | 試す |
| --- | --- | --- |
| [About Face](https://www.wiley.com/en-gb/shop/general-introductory-computer-science/about-face-the-essentials-of-interaction-design-4th-edition-p-9781118766576) — 目標指向の設計。機能要求を集めても利用者の目的や作業の順序は見えてこない | 「配信担当者は会話中にノイズ源を特定する」のように、利用者・状況・達成条件を1文にする。監視→特定→操作のシナリオから必要な情報を逆算する | ノイズ源の発見からミュートまで、別画面を記憶しながら往復していないか |
| [Designing Interfaces](https://www.oreilly.com/library/view/designing-interfaces-3rd/9781492051954/) — 繰り返し起きる課題をインタラクションパターンとして扱う | 一覧と詳細、キャンバスとインスペクタを候補にし、何が何を選択するのかを書いてから選ぶ | 隣の項目を比較する課題と、1項目を長く編集する課題の両方で試す |
| [The Design of Everyday Things](https://mitpress.mit.edu/9780262525671/the-design-of-everyday-things/) — シグニファイア、対応関係、フィードバック | 操作前に「何ができる」、操作中に「何を動かしている」、操作後に「何が変わった」を別々に点検する | 初見の人にフェーダーの作用先を予測してもらい、操作後に実際の結果を説明してもらう |
| [Designing with the Mind in Mind](https://shop.elsevier.com/books/designing-with-the-mind-in-mind/johnson/978-0-12-818202-4) — 知覚、注意、記憶の制約をUIの判断に結びつける | 関連する値を同じ視野に置く。外観が似た行を並べるときは、距離と整列でラベルの所属を明確にする | 作業を中断して戻った人が、選択中の対象と未確定の変更を再発見できるか |
| [Refactoring UI](https://www.refactoringui.com/) — 階層、余白、色、文字の強弱を具体的に調整する | 測定値・単位・補足を同じ強さで描いている行で、単位の強調を下げ、数値を揃え、間隔を意味のまとまりに合わせる | 暗色・明色・選択状態で、値を走査する速さと単位の読みやすさを両方見る |
| [Universal Principles of Design](https://www.quarto.com/ourbooks/bookinfo.aspx?bkey=95108265&ean=9780760375167) — 分野を横断する設計原則を適用条件とともに使う | 操作頻度・到達距離・ターゲットサイズから、頻用操作をどこに置くか比較する。近くに置くことで誤操作が増える場合も記録する | タッチとポインタで同じ操作を繰り返し、所要時間と隣接ターゲットの誤選択を記録 |
| [The Visual Display of Quantitative Information](https://www.edwardtufte.com/book/the-visual-display-of-quantitative-information/) — 数量関係を正しく伝え、比較に必要な情報を図の中に残す | チャンネル比較には共通目盛・単位・測定点を使う。軸を個別に自動拡大すると同じ高さが別の音量を表すので、個別変動の観察用に限定する | 同じ既知信号を2系統に入力し、同じ値が同じ高さに描かれるか。欠測とゼロを区別できるか |
