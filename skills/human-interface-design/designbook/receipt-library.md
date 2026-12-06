# From search to a recoverable bulk move

Open the [offline receipt library](examples/index.html#app=receipt-library) from a local checkout in a browser. GitHub's file view displays the source instead of running it. The study uses invented receipts and restores its state after reload when browser session storage is available. To start over, expand **Study controls** and press **Reset example**. The screenshots show the same study.

## Find the two intended receipts

Search **Inbox** for `Juniper` and select both results. The receipts share a filename, but their dates and amounts differ. Change the query to `North`. The study clears selections outside the search results and says why.

Keep selections within the search results when commands apply to visible rows. If users need to collect items across searches, show the entire selection in a persistent tray and let users remove items from it. Otherwise a command can act on receipts the user cannot see.

![The comparison shows two Elm receipts with the same date and amount but different printed times and receipt numbers.](../assets/library/find.webp)

## Make the identifying evidence carry the composition

Lead the register with merchant and date, not the repeated filename. Put amounts at the right edge. **Listed total** includes all search results even if only one receipt is checked. [Receipt Library visual specification](examples/receipt-library/DESIGN.md)

Choose **Compare matching Elm receipts**. Both originals say May 16 and $23.76, but their printed times and receipt numbers differ. Compare those details before choosing **Keep** or **Include** beneath either paper. **Inspect** enlarges that paper without changing your choice. **Review move** returns to the pair with the decision beneath each original. If a selected receipt is outside the pair, read the listed items on the move slip before confirming.

## Interrupt at the point where a wrong action matters

Choose **Find Juniper receipts**, select May 12 and May 14, and press **Review move**. Reload before you confirm. With session storage available, the pending review returns with the same targets. Neither file moves.

While reviewing the move, expand **Study controls** and press **Simulate library update**. The May 12 receipt disappears. The library adds a receipt with the same merchant, amount, and filename.

![The pending review marks the May 12 receipt as no longer available. Move to Expenses is disabled.](../assets/library/stale.webp)

You did not select the new May 15 receipt. The review keeps the original names and dates so you can identify what changed. **Move to Expenses** is disabled. Press **Cancel** or Escape. The May 14 receipt remains selected.

Use evidence that distinguishes the selected items. In a photo library, a thumbnail or capture time might identify a photo better than the date alone. In a shared service, validate the same targets at commit time so the move also handles changes after review.

## Account for every outcome

Select the May 15 receipt as well. Press **Review move**, then **Move to Expenses**. The May 15 receipt moves. The May 14 read-only copy stays in **Inbox**.

Read the result and reload. Open **Expenses** and press **Undo last move**. Check both folders. The May 15 receipt returns to **Inbox**, and the May 14 receipt stays there exactly once.

![The move result shows May 15 moved to Expenses, May 14 stayed in Inbox, and Undo last move is available.](../assets/library/result.webp)

| Message | Information the user can act on | Mistake to avoid |
| --- | --- | --- |
| No matching receipts | Keep the folder and query visible. **Clear search** shows the folder contents again. | An **Import** button suggests that the library has no receipts. |
| Library changed during review | Use the original receipt details to identify the missing item. Keep the destination visible while the user decides what to do. | Substituting a nearby row makes the confirmation apply to a different receipt. |
| One moved, one stayed | Show the destination, identify the receipt that stayed, and say why. State which move the user can undo. | A success toast alone hides unfinished work. A generic **Retry all** can repeat a successful move. |

**Write the result around what the user can do next.** "Move failed" does not say which receipts moved. "1 moved to Expenses. Juniper Cafe (May 14) stayed in Inbox. Shared copy is read-only." gives the user enough detail to check both folders. Offer a retry for temporary failures. Retrying a read-only copy with the same permissions cannot help. Keep the full result visible if users need to reconcile items later. If undo applies only to the most recent operation, say so in the button label.

**Verify the keyboard path.** Tab to a checkbox and select it with Space. Open **Review move**, then press Escape. Check focus after canceling, after a successful move clears the selection, and after undo. Announce a short result as a [status message](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html). Keep the full explanation available in place. On supported devices, listen for missing or duplicate announcements.

**Record the visual decisions in DESIGN.md.** Trace the selected-row fill, focus outline, and partial-result colors to the tokens and component roles in the [visual specification](examples/receipt-library/DESIGN.md). Keep selection rules, what reload restores, undo scope, and test observations in this walkthrough. For production, also test concurrent updates, storage failures, and accessibility on target devices.
