# From search to a recoverable bulk move

Open the [self-contained receipt library](examples/receipt-library.html) from a local checkout in a browser. GitHub's file view displays its source. The example uses invented receipts, with local session storage for reloads where available. Expand Study controls to reset it. These captures come from that same example.

## Find the two intended receipts

Search Inbox for Juniper and select both results. The dates and totals disambiguate two identical filenames. Change the query to North: the hidden selections clear and the study explains why. This scope works for commands on visible search results. A curation tool that intentionally collects across searches needs a persistent selection tray with visible membership and a way to remove individuals. Silently keeping hidden targets would give a small result view an unexpectedly large command scope.

![Juniper search with two distinct receipts checked and a scoped Review move command](../assets/library/find.webp)

## Make the identifying evidence carry the composition

The repeated filename originally occupied the strongest line. The revised ledger leads with the merchant, keeps the date beneath it, and gives the amount a fixed trailing edge. Review and Expenses preserve that order. With only one of two matches checked, the listed total still describes both results and the action bar describes the one selected. At narrow widths, let the small paper motif disappear before sacrificing the date. [Design record](examples/DESIGN.md)

## Interrupt at the point where a wrong action matters

Restore the Juniper selection and choose Review move. Reload before committing. The destination, target identities and read-only indication should survive while the files remain in Inbox. In the dialog expand Study controls and simulate a library update. A look-alike with the same merchant, amount and filename arrives, and the May 12 receipt disappears.

![Move review explicitly names the missing May 12 receipt alongside the surviving May 14 receipt and disables commit](../assets/library/stale.webp)

The new May 15 receipt has never been selected. The dialog retains the *original* names and dates so the user can account for the change. Move is disabled. Cancel or Escape returns to the list with the May 14 receipt still checked. For a photo library, a small thumbnail or capture time might be stronger evidence than date alone. In an actual shared service, validate the targets again when committing and handle changes that occur after review.

## Account for every outcome

Select May 15 as well and move both. The ordinary receipt moves. The read-only shared copy stays. Read the result, reload, visit Expenses, and undo the last move. Check both folders. The successful receipt returns to Inbox and the original shared copy remains there exactly once.

![A persistent result names the receipt that stayed in Inbox and offers Undo last move for the successful item](../assets/library/result.webp)

| Message | Information the user can act on | Mistake to avoid |
| --- | --- | --- |
| No matching receipts | Current folder and query remain visible. Clearing the search recovers the contents. | An Import button here implies the library has no data. |
| Library changed during review | Identify the missing receipt by its distinguishing evidence. Keep the destination visible while the person decides what to do. | Silently substituting an adjacent row makes a valid confirmation act on a different item. |
| One moved, one stayed | Retain the destination, the failed item's name or other identifier, reason, and the scope of Undo. | A success toast hides unfinished work. A generic Retry all can repeat a successful operation. |

**Design the copy from the recovery path.** “Move failed” leaves the operation's outcome ambiguous. “1 moved to Expenses. Juniper Cafe (May 14) stayed in Inbox. Shared copy is read-only.” lets the person verify both locations. A retry makes sense for temporary unavailability; retrying a read-only copy with the same permissions cannot help. Keep a persistent result if the person must reconcile items later. If the product offers undo for only the most recent operation, name it accordingly.

**Walk the non-pointer path.** Tab to a checkbox, select it with Space, open review, and cancel with Escape. Check the focus destination after cancel, after a successful move removes the invoking selection, and after undo. Use a status announcement for a short result and leave the full explanation readable in place. Inspect actual spoken output on supported devices for duplicate or missing announcements. [Modal dialog keyboard behavior](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [Status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

**Handoff to DESIGN.md.** Record the selection policy, restoration boundary, distinguishing metadata, destination, and behavior when a reviewed object disappears. Attach the changed-library capture next to the rule. Specify that a preview, a checked item, and a committed move have separate identities. Production verification also needs concurrent updates, storage failures and target-device accessibility testing. The local study exercises the interaction contract with fixed data.
