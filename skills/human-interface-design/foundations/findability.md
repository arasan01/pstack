# Design the route from a memory to an object

Someone wants the cafe receipts from a trip. The scanner named every image Receipt.jpg. A filename search technically works and still leaves the user with the original problem. Start by asking what they remember before showing them the current interface: the merchant, approximate date, total, folder, or the appearance of the paper. Use those clues to decide what is searchable and what belongs in a result.

![Two Juniper Cafe receipts with the same filename, distinguished by amount and date in a filtered Inbox](../assets/library/find.webp)

In this original study the matching merchant establishes relevance and the dates distinguish May 12 from May 14. Reading “2 selected in Inbox” alongside the folder and query tells the user where the next command will act. The amount matters here more than the file extension. A photographer choosing a frame by composition would need a thumbnail large enough to spot a gesture. Choose the preview by the distinction people must make.

## Map places, objects, views, and actions before drawing navigation

| Question | Receipt example | Consequence |
| --- | --- | --- |
| Where does an object live? | Inbox and Expenses are mutually exclusive folders in this study. | Moving changes location. Opening Expenses must reveal the same receipt identity. |
| How else can it be found? | Merchant and date are properties used for retrieval. | Filtering changes what is visible. It must not silently reclassify the document. |
| What is an alternate view? | Recent could show items across both folders. | Include the source folder in the result if the next command depends on location. |
| What is an action? | Move changes the location of selected receipts. | Put the verb next to its scope. A destination called Expenses and an action called Expense have different implications. |

Test competing structures with the same object. In a *folder*, moving the last receipt out makes the source empty. In an *album*, adding a photo normally leaves a library copy. Ask a first-time user what they expect to find in the original location after acting. If their answer differs from the data model, changing a folder icon to an album icon is unlikely to fix it. Rename the command, show both locations, or choose the model that fits the job.

## Give each empty view the right exit

An empty library before the first import needs a way to add supported files and an explanation of where they will go. A previously populated Inbox with no matches needs the active query and Clear search. An empty Expenses folder after Undo can be the correct outcome. A source the app cannot read needs a way to inspect access. Treating all four as “Nothing here yet” invites unnecessary re-imports, permission prompts, and duplicate work.

For a larger library, trial two retrieval paths. Give one participant a known merchant and exact amount; give another an approximate date and no filename. Record the first place they look, how many details they open, and the evidence that makes them stop. Improve the first incorrect branch before adding more filters. If merchant names come from imperfect text recognition, retain browsing by date or visual content. A useful zero-result message cannot make an unindexed attribute searchable.

## Make navigation survive a change of presentation

On a phone, store query, selection IDs, list anchor and previewed item independently before pushing detail. Back should recover the filtered list at a recognizable position. On a tablet or desktop, selecting a preview can replace the adjacent pane while leaving the same list in view. Do not make highlighting an item for preview implicitly add it to a bulk move. When a selected item disappears, return to a surviving object or meaningful list control and explain what changed.

Test interruption with a new object inserted at the top, another removed, a changed sort order, and two identical names. An array index or restored count cannot establish identity. Inspect the exact merchant and date at the commit boundary. [Run the receipt-library study](../designbook/receipt-library.md)
