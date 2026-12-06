# Review and recover receipts in Receipt library

Open [Receipt library](examples/index.html#app=receipt-library) in a browser from a local checkout. The walkthrough uses the sample **Foxbridge Studio** business. No files leave the browser. The study does not perform real optical character recognition, make payments, or sync accounting records.

If you've already changed the sample records, open the Studio in a fresh browser session to start with the records below. Reloading in the same session can restore the previous state.

## Keep two purchases with the same total

1. Open **Costs**. At narrow widths, use **Show navigation** first. In the **Inbox**, enter `Elm` in **Search Costs** and press Enter. Find item `2191550120`.
2. Open its **Possible duplicate** warning and choose **Review item**. Compare item `2191550120` with the original `2191550110`. If you see one original at a time, switch with **View original** and **View duplicate**.
3. Read the printed time and receipt number on each original. Both totals are £140.00. The later purchase says `08:29:05` and `EH-0893`. The first original says `08:24:19` and `EH-0821`.
4. Choose **No, it's a different purchase** to keep both records. Check that `2191550120` stays in Costs. To check both IDs, also look up the original in **Submission history**.

Lead with the merchant and date in the register. Align the amounts so the operator can scan them. When those details match, place both originals beside the decision. A repeated filename or a matching total cannot establish identity.

## Confirm and restore a duplicate

1. Return to **Costs**. Open **Review item** on the warning for item `2191550130`. The printed time and receipt number match the original `2191550110`.
2. Open **Yes, it's the same purchase** and choose **Delete image**. The local register marks `2191550130` as a confirmed duplicate. Check that the item leaves the Inbox.
3. Open **Submission history** and choose **Costs and sales**. Enter `2191550130` in **Search submission history** and press Enter. Use **Restore** on that row. Check that `2191550130` returns to the Inbox and the other two records stay put.

The decision applies to one item ID. It does not apply to the supplier or other rows with the same amount. Search filters the register without moving records. After you restore an item, report where it returned and verify which other records stayed in place. Test keyboard focus on **Review item**, the decision controls, and **Restore** separately from the result announcement.

## Check the original file

Upload a PDF you can use as sample data. Find the submission in **Submission history** and use **Download original**. If browser storage is available, reload and download it again. Compare both downloads with the uploaded file. The bytes should match. The file preview and editable receipt fields are separate from the downloaded original.

## Trace the comparison through the code

1. Start with [the receipt entry HTML](examples/receipt-library/experience/index.html). It loads the styles and classic scripts from the same directory.
2. In [`queues.js`](examples/receipt-library/experience/queues.js), find **Review item**. Its `duplicate` handler opens the comparison with the row's item ID.
3. In [`review.js`](examples/receipt-library/experience/review.js), follow `comparison` and the `different` and `delete-duplicate` actions. In [`model.js`](examples/receipt-library/experience/model.js), follow `compare`, `restore`, and `commit` to see what changes and gets logged. Then follow `history` in `review.js` to see where **Restore** appears.
4. Compare the document cards, warning, focus outline, and decision controls with the [visual specification](examples/receipt-library/DESIGN.md). Use [`files.js`](examples/receipt-library/experience/files.js) if you need to follow the original PDF rather than the metadata.

Compare with [Dext's duplicate-item guide](https://help.dext.com/en/articles/841401-why-was-my-cost-item-marked-as-a-duplicate). The browser exercise covers the local decisions and recovery, not native OCR quality, simultaneous updates from multiple users, or external accounting permissions.
