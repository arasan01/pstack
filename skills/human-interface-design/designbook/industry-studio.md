# An interface studio across twenty industries

Open [the studio index](examples/index.html) locally. Every study runs in the browser using bundled files and invented data. The questions below define the acceptance tasks. Models such as nominal tile width, subtitle speed budget and rail walking time are simplified fixtures.

![Receipt library with the selected receipts, dates and aligned amounts](../assets/library/find.webp)

## Prepare and commit

| Study | Try it and check the outcome |
| --- | --- |
| [Receipt library](examples/receipt-library.html) · Expense management | Filter two identical filenames, simulate a changed source during review, then move and undo only the eligible receipt. |
| [Cue desk](examples/cue-desk.html) · Broadcast production | Prepare Interview, verify Studio wide remains on air, take once, then verify Take is unavailable. |
| [House seats](examples/seat-plan.html) · Performing arts | B2 and B4 straddle an occupied seat. Verify only the adjacent B1/B2 pair can be held and released. |
| [Pick face](examples/pick-face.html) · Warehouse operations | Check a short bin, pick from A2 and verify a second click cannot debit stock. |
| [Table book](examples/table-book.html) · Hospitality | Try four guests at T1, switch to T2 and seat them. Occupancy and spare capacity must remain distinct. |

## Compare measurements

| Study | Try it and check the outcome |
| --- | --- |
| [Gauge bench](examples/gauge-bench.html) · Precision manufacturing | Inspect the upper limit and one increment above it. The inclusive boundary must agree with the band. |
| [Type proof](examples/type-proof.html) · Editorial design | Lengthen the headline, see the overflow distance, then reduce size until the proof fits. |
| [Connection board](examples/connection-board.html) · Rail operations | Try +4 minutes with the step-free path. Distinguish zero margin from a missed connection. |
| [Split clock](examples/split-clock.html) · Competitive swimming | Change the target. Signed differences change while measured splits and the slowest length remain fixed. |
| [Subtitle fit](examples/subtitle-fit.html) · Localization | Halve duration with the text fixed. Verify the doubled reading rate and the project-specific limit. |

## Inspect the object

| Study | Try it and check the outcome |
| --- | --- |
| [Condition map](examples/condition-map.html) · Museum conservation | Record a chip at the rim, select the foot, then undo. The reversal must apply to the rim. |
| [Map layers](examples/map-layers.html) · Cartography | Hide crossings. The river stays visible and the caption must stop asserting that a bridge is visible. |
| [Onion view](examples/onion-view.html) · Animation | Compare frame 3 with frame 2, then return to frame 1. A prior pose must never wrap from frame 5. |
| [Sprite proof](examples/sprite-proof.html) · Game art | Match the key and background, toggle the outline, then change the background again. Inspect the actual silhouette. |
| [Take log](examples/take-log.html) · Film production | Circle take 1, log take 2, and verify that the editorial choice stays on take 1 until explicitly changed. |

## Compose a pattern

| Study | Try it and check the outcome |
| --- | --- |
| [Loom card](examples/loom-card.html) · Textile design | Switch from plain weave to twill, then change warp color. The diagonal repeat should survive the recoloring. |
| [Beat grid](examples/beat-grid.html) · Music production | Activate 1 &, advance one step, then mute that step. The playhead must stay put while Hit becomes Rest. |
| [Fold proof](examples/fold-proof.html) · Print finishing | Flip the outer sheet, then select the inner sheet. Verify all four faces account for pages 1 through 8 exactly once. |
| [Shelf plan](examples/shelf-plan.html) · Ceramics studio | Place two platters, try adding a cup, then remove a platter. Include the spacing between pieces in the fit decision. |
| [Tile course](examples/tile-course.html) · Interior architecture | Compare edge and balanced courses at 100 cm, then choose 90 cm. Both layouts must use three full tiles at 90 cm. |

## Carry an observation back into the design

In the receipt library, search starts with the merchant and the date, yet the first version gave the repeated filename top billing. The revised row leads with the merchant, puts the date in the same place in every row, and aligns the amount at the outer edge. Review uses the same order. The separate listed total describes the filtered set even when only one item is checked. Repeat the exercise with several receipts from the same merchant before promoting this hierarchy to a rule.

The proof column exposed a different failure. A responsive preview silently changed the measured print width. Keep the logical column at 240 px in this study and let its surrounding viewport scroll when necessary. Verify the same string and size on both sides of the breakpoint. A screen-size check that only looks for horizontal overflow would miss a changed verdict.

In the seat plan, two separated seats filled the selection while other seats still appeared available to click. Disable extra choices at the limit and explain which selection to release. In the cue desk, a successful transition originally announced only that two panels matched. Name the committed scene so a listener can identify the live output. In the receipt library, block an all-read-only move to preserve the previous successful operation’s undo.

For another product, start with a plausible wrong action, run it, change the smallest relevant visual or behavioral decision, then replay the exact fixture. Compare one adjacent workflow as well. Keep the test observation in the walkthrough and record the resulting visual tokens and component rationale in [DESIGN.md](examples/DESIGN.md). Browser exercises establish fixture behavior. Field testing is needed to establish recognition, comfort and suitability for real operators.
