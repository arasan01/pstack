# Foundations

## Start with the decisions users make

Write one task sentence with a done condition. For example, “Find the noisy source and mute only that channel while the current scene remains live.” Walk the path as a first-time user, then as someone repeating it under pressure. Distinguish navigation, selection, editing, and committing. Do not make one ambiguous click do all four.

| Principle | Apply when | Design move | Check |
| --- | --- | --- | --- |
| Recognition over recall | Several objects, modes, or steps compete for attention | Keep current scope, selection, and next action visible. Put units with values and labels with their controls. | Resume after an interruption without remembering a hidden mode. |
| Proximity and similarity | Many controls or values are scanned together | Use consistent alignment within a group and greater separation between groups. Distinguish similar-looking controls that act on different scopes. | Find the right control without reading every label. |
| Target acquisition | Actions are frequent, near each other, or used with touch | Increase effective hit area or spacing, reduce pointer travel, and put repeated actions close to the work. Treat Fitts's law as a tradeoff, not a fixed-size prescription. | Test mis-hits on the actual input device and size. |
| Choice and familiarity | The same menu serves both discovery and repetition | Group by task or object. Retain stable locations and make expert shortcuts learnable. Do not apply Hick–Hyman as a reason to hide a frequently compared option. | A novice can discover it and an expert can repeat it. |
| Progressive disclosure | Detail is useful only after a choice or for a minority of workflows | Hide configuration detail, not verification or state needed to prevent a wrong action. | Current selection, active mode, and material consequences are still visible. |
| Error prevention and recovery | Mistakes cost time or affect another person or live output | Prefer constraints, preview, or undo. Confirm an irreversible action when the effect cannot otherwise be made obvious or recovered. | Make the most likely mistake and complete recovery. |

## Specify a component as behavior

Record purpose and scope, role and name, visual and accessible state, value and units, supported input, focus entry/exit, when updates commit, validation, and recovery. For example, a gain field may display dB, accept a typed value, cancel on Escape, and commit a single undoable edit. The meter beside it is a readout, not an input.

Only design states that can occur. Distinguish empty from loading, partial from failed, disabled from read-only, stale from current, and local edits from committed state. Preserve useful context when a request fails or retries. If controls can be unavailable, explain why and provide a route to recovery where one exists.

## Make access part of the primary path

Expose a programmatic name, role, value, and state. Prefer semantic controls or platform accessibility APIs over drawing controls without semantics. Preserve readable contrast, visible focus, understandable keyboard order, non-color cues, and usable zoom or text scaling. Document a non-drag or non-gesture route when manipulation is essential. Communicate state transitions without announcing every sample of a meter. Test Japanese and long translated labels, bidirectional text where supported, localized decimal input, and reduced motion in the target environment.

Use the applicable platform guidance and web standard in context. Do not translate a CSS pixel threshold directly into iOS points, Android dp, or host editor pixels.

Sources: [NN/g usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## 「何を見て、何を決めるか」から画面を起こす

「録音一覧にタグ、検索、プレビューを付けたい」という要求だけでは配置は決まらない。直前に起きた作業を1件再現する。たとえば「昨日のリハーサルで、曲の入りを間違えた直後のテイクを選んで送る」。この人が覚えているのはファイル名ではなく、日付、前後関係、聴けば分かる冒頭の音。日付で絞る、連続したテイクを並べる、選択を変えながら同じ箇所を試聴する、送信対象を確定する、という順で設計する。

| 作業中の問い | 決定に必要な手掛かり | 画面上の結果 |
| --- | --- | --- |
| どの収録日か | 日付・会場・セッション名 | 一覧をセッション単位でまとめる。「昨日」は翌日も同じ資料が読めるよう絶対日付を併記 |
| 隣のテイクとどう違うか | 収録順・長さ・音 | 絞り込み後も順序を保つ。試聴しても一覧の位置が動かない |
| どれを送るのか | 選択対象と再生対象の一致・不一致 | 試聴中と送信候補を個別に示す。送信直前に対象名と長さが読める |
| 割り込み後に再開できるか | 最後に比較した対象と試聴位置 | 検索条件・選択・再生位置のどれを復元するかを決める |

ここで一覧から詳細へ毎回遷移する案なら、2テイクを交互に聞くたびに往復が必要になる。行内試聴なら比較は速いが、タッチ画面では「行を開く」と「再生する」の誤押下が増えうる。日付・名前だけ渡して探させる試験では差が出ない。似た長さ、似た名前、冒頭の音だけ違う録音を用意し、試聴中に別行を選択してから送信するところまで試す。
