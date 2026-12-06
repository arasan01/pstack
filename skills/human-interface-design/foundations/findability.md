# Design the route from a memory to an object

Someone wants to find the cafe receipts from a trip. The scanner named every image `Receipt.jpg`, so a filename search cannot tell the receipts apart. Before you show the interface, ask what the person remembers: the merchant, approximate date, total, folder, or how the paper looked. Use those clues to choose what users can search for and which details appear in each result.

![Earlier receipt study showing two Elm originals with the same amount and date but different printed times and receipt numbers](../assets/library/find.webp)

In this earlier interface, the left register uses merchant, date, and amount to distinguish the Juniper receipts. In the preview, only the printed times and receipt numbers distinguish the two Elm purchases. Show the details users need to tell items apart. For a photographer comparing frames, show thumbnails large enough to distinguish a gesture.

## Map places, objects, views, and actions before drawing navigation

Use the earlier two-folder example to separate the object, view, and action:

| Question | Two-folder example | Consequence |
| --- | --- | --- |
| Where does an object live? | A receipt lives in either **Inbox** or **Expenses**, never both. | After a move, look for the same receipt in **Expenses**. |
| How else can users find it? | Users can search by merchant and date. | A filter changes which receipts appear. It does not move them. |
| What is an alternate view? | **Recent** could show items from both folders. | Show the source folder when a command depends on location. |
| What is an action? | **Move** changes the folder of the selected receipts. | Put the verb next to the selection it affects. **Expenses** names a destination. **Expense** sounds like an action. |

Compare navigation models by asking a first-time user where they expect to find an item after an action, before they take it. Moving the last receipt out of a folder leaves that folder empty. Adding a photo to an album usually leaves the photo in the library. If the user's prediction does not match the data model, changing the icon alone may not help. Rename the command, show both locations, or choose a model that fits the task.

## Give each empty view the right exit

Match the next action to the reason the view is empty:

- Before the first import, offer a way to add supported files and show where they will go.
- If a search finds nothing in a populated **Inbox**, show the active query and offer **Clear search**.
- If **Undo** leaves **Expenses** empty, treat the empty folder as a valid result.
- If the app cannot read a source, offer a way to inspect access.

In a larger library, ask one participant to find a receipt by merchant and exact amount. Give another participant an approximate date and no filename. Record where each person starts, how many items they open, and what tells them they found the receipt. Fix the first wrong turn before adding filters. If text recognition gets merchant names wrong, let users browse by date or appearance. A zero-result message cannot make an unindexed field searchable.

## Make navigation survive a change of presentation

On a phone, store the query, selected item IDs, list anchor, and previewed item separately before opening the detail view. When the user goes back, restore the filtered list at a position they can recognize. On a tablet or desktop, update the adjacent preview pane without replacing the list. Opening a preview must not add the item to a bulk move. If a selected item disappears, move focus to a remaining item or a usable list control. Tell the user what changed.

While a confirmation is open, insert an item at the top, remove an item, or change the sort order. Include items with the same filename. Check which record the action affects. The row index and selection count do not identify it. In the [current Receipt library walkthrough](../designbook/receipt-library.md), compare the printed evidence and recover an exact item ID from the submission history.
