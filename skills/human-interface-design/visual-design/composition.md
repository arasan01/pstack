# Composition, beauty, and the work a screen supports

## Where an impression of beauty can come from

Consider a mastering plugin. Before playing audio, the engineer sees a stable axis, a clear gain-reduction readout, and one large control exactly where the hand expects it. During playback, digits change without shifting the surrounding controls. Some of the perceived refinement comes from how readily the eye can interpret the surface. Processing fluency is one account of aesthetic pleasure. It does not predict everyone's preferences or prescribe a particular style. [Reber, Schwarz, and Winkielman](https://pubmed.ncbi.nlm.nih.gov/15582859/)

Three judgments can diverge. A musician might enjoy an unusual engraved dial, correctly identify it as a control, and still struggle to read its value. Judge each separately:

| Judgment | Design lever | How to examine it |
| --- | --- | --- |
| “The whole thing hangs together.” | Repeat a few alignments, edge treatments, and type roles across the surface. | Put the default, selected, and error screens side by side. Which element unexpectedly looks like it belongs to another product? |
| “It has character.” | Choose one departure from the prevailing rhythm that reflects the product: an oversized gain dial, a carefully drawn waveform, or a distinctive title face. | Ask what people remember after the screen closes. Was the memorable feature also relevant to the task? |
| “It feels well made.” | Keep targets steady, values aligned, edits reversible, and feedback consistent during use. | Repeat the same adjustment ten times, resize midway, then undo. Record jumps, missed inputs, and interruptions separately from preference. |

For a direction review, hold content, wording, and functionality constant. Show a plain and an expressive treatment in alternating order. First ask which feels appropriate and what detail led to that judgment. Then have people find a clipping channel in each. A preferred treatment that hides the warning needs another iteration. Record both observations in DESIGN.md so functional improvements do not inadvertently erase the character people valued.

## Budget space by relationship

A gap can attach a label to a field, separate two operations, or reserve room for the hand. Those are distinct jobs. In a stereo channel strip, equal gaps above and below a “Pan” label leave it ambiguous which knob it names. Try a smaller label-to-control gap and a larger gap before the next parameter. Then cover the enclosing borders: the label should still belong to the intended knob. For controls compared across channels, keep baselines and scales aligned even when one label wraps.

![Wide and narrow time range inspectors keeping the same two time values side by side](../assets/studies/inspector.webp)

Both widths show the same selection. In the narrower panel the label moves above the pair, leaving start and end on one baseline. Compare that with wrapping only the end value, which would make the two endpoints harder to scan as a unit.

**Worked width budget.** For a 360-unit asset inspector, reserve 16 units on each edge, 96 for each of two value fields, and 8 between them. That leaves 128 units for a label *and its trailing gap*. With a 12-unit gap the label can occupy 116. Measure a real translated label at the supported text scale. If it needs 144, the row is short by 28. Moving the label above the fields preserves numeric comparison side by side. Shrinking both fields may truncate a sign or unit. For a repeatedly scanned comparison table, moving each label above its row may instead destroy column alignment: put shared labels in the header. These dimensions are a fixture, not platform targets.

Tune spacing at three scales: inside the control (glyph and hit area), between controls (ownership and error rate), and between regions (workflow and simultaneous visibility). Inspect the glyph bounds as well as the layout boxes: font ascent, icon padding, and borders all contribute to the gap users actually see. Test the shortest, longest, and two-line labels at actual size. Check a densely populated surface as well as the empty state before promoting a spacing choice to a token.
