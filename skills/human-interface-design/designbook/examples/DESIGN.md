# Interface studio design decisions

## Receipt library

Lead with the merchant, then the date and filename. Use the same order in Inbox, the review dialog and Expenses. The identical name Receipt.jpg cannot carry the hierarchy. Keep the amount on a stable trailing edge using tabular numerals. At narrow widths, remove the paper motif before removing identifying information.

![Juniper results with stable amount alignment and selection separate from the filtered total](../../assets/library/find.webp)

Use a warm paper surface for the ledger and a dark green masthead for identity. The small receipt silhouette in the masthead also appears as a quiet record marker. Keep shadow at the sheet boundary so each row can share an alignment with its neighbors. Selection uses a check, a leading rule and a pale fill. Keyboard focus gets its own outline. Reserve the amber surface for an unresolved change or a partial result. An all-success result has a separate treatment.

The folder counts describe folder membership. The listed total describes the current filter. The action bar describes only checked records. Compare one selected receipt against two matching receipts. In confirmation, label unavailable and read-only targets individually. A command with no eligible targets cannot replace the undo history of the preceding move.

## Choose which geometry can adapt

A studio page can reflow while a measured artifact keeps its coordinate system. For the print proof, 240 px is the content width and the two borders sit outside it. For CAD, the origin stays fixed while the dimension changes. For a video trim, the draft out point and existing cut coexist until commit. When testing responsive behavior, verify the computed result as well as checking for clipped controls.

## Evaluate the rendered interface in use

Fill a text field with a real headline. A form can accept scripted input even when its painted entry area is too narrow to read. Inspect the actual visible text at a narrow window and repeat the edit with a keyboard. For a limit such as two selected seats, try a third target before committing and make the recovery path clear. For an immediate broadcast action, check that the result names the scene now on air.

Across the studio, use the established [workspace families](../workspace-families.md) and [task studies](../industry-studio.md) to select the right comparison. The examples use fixed data. Validation on real remotes, audio hardware, touch devices and assistive technology belongs to the product that adopts a pattern.
