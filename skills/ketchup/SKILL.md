---
name: ketchup
description: "Catch the user up on what changed in this chat since their last message, in plain words and small visuals. List every item waiting on them with what they need to decide it from the reply alone. Use for /skill:ketchup."
---

# Ketchup

Start after the last message the user wrote in this chat before `/skill:ketchup`. Ignore notifications and subagent results when finding that boundary. Explain each change and every decision still waiting on the user. Assume the user remembers their last message and nothing after it.

Use the plain language of [`/skill:bro`](../bro/SKILL.md), but write a recap rather than a restatement. Say what changed for the user, not how you did it. Say "the tests pass", not "CI is green". Leave out hashes, file paths, commands, build numbers, and test counts unless the user needs one to act. Use names the user recognizes for PRs, branches, and agents. If a fact needs context, give the context or leave the fact out.

## Gather what changed

Keep this turn read-only. Use existing material for visuals. Don't change code, start an app or a job, or post anything. Collect work you've done since the user's last message, subagent reports, and messages from anyone else in the chat. Check the current state of every PR, CI run, or agent involved. Verify each number against its source and mention any correction.

If the chat was shortened, recover the missing turns from this session only. If the boundary is unavailable, say which part you can cover. Don't report "nothing happened" for a missing record. If this is the first message in an empty chat, say there's nothing to recap and stop.

Check later replies and results before carrying a request forward. If the user approved a preview and rendering failed, report the failure. Don't ask them to approve the same preview again or assume they approved publication. If a job stopped reporting, give its last confirmed result and mark its current state unknown.

An action item is a decision or step only the user can take, such as a product choice, an approval, or granting access you lack. Include unresolved items even if they predate the recap. Give a pending irreversible step one line and no visual. Omit work you can do yourself and steps the user didn't request and the work doesn't need.

One decision can cover several items, such as a set of PRs awaiting merge. For each item, collect its link, what it changes for users, your recommendation, the evidence for it, and the risk. Write "unknown" for any fact the user needs to decide but you can't establish. Omit links you don't have.

## Write the reply

Keep the summary of what happened under 100 words, excluding visuals. Use fewer words if less happened. Omit work that changed nothing for the user. Allow about 30 words per action item. With two items, the full reply should be well under 150 words, excluding visuals. With thirty items, it needs far more. Never omit or shorten an item to meet a word count. Don't replace a list with a count or an item with a link. A link can provide more detail, but the reply alone must be enough to decide.

Open with one short sentence that names what waits on the user, or says nothing does. The action items give the detail. If nothing happened and nothing waits on the user, say so and stop.

Show what happened, starting with visuals. Embed screenshots and videos from the work first, then any diagram that explains a change. Give one short bullet per request. Say what happened and whether the work is done, still running, failed, or not checked. Use plain sentences: "Search was slow from a missing index", not "Search review: done" or "Slow search: missing index". Name any bug you found and fixed. Each line must be accurate on its own. Don't mark work done if it still waits on the user. Don't repeat details from the action items. Under the summary, give at most three short lines that tell the user something new or change what they must do. Then name any remaining work you can do yourself in one line.

List the action items next. Ask the user to make the decision or take the step they own, such as merging, approving, or choosing an option. Give your recommendation. Include what you would do first, what must happen first, and anything that cannot be undone. Give the number or link of each PR, issue, or agent involved, including those tied to individual options.

For one item, use one bullet. Name the item once and state the decision or step, your recommendation, what it changes for users, the evidence for your recommendation, and the risk. When several items share a decision, state it and your recommendation once. List the items in separate bullets, riskiest first. Give each item's link and name, what it changes for users, the evidence for your recommendation, and the risk. Give a separate recommendation for an item only if it differs from the shared one. State each item's risk even if it is low, such as "Low risk: only the colors change." Mention the cost of waiting only if it goes beyond delay, such as a missed deadline or lost data.

When the user must choose, list every option considered. State each option's benefit, cost, and current status if it has one. The costs describe the risks, so don't add a separate risk line. If screenshots above show the options, put each option's benefit and cost below its screenshot.

## Visuals

A visual is a picture: a screenshot, a video, a Mermaid diagram, a runtime-native chart or diagram, or a generated image. A Markdown table is not a visual unless the runtime renders it as a chart.

Draw when a picture is clearer than text. Examples include how a design or system works, a PR stack or dependency chain with each PR's state, a before and after of a fix, or options side by side. Don't draw status lists, action item lists, or unconnected boxes. Don't repeat a fact across visuals or between a visual and the text.

Use at most six boxes per visual and at most eight words per box. Use plain labels, not tags like "Tests: pass". If a fact needs a full sentence, put it in the text or omit it.

Embed screenshots and videos inline when the change is visible, not only as links. If a visible change has none, mark its summary line "No screenshot yet," and say there what changed on screen. Draw diagrams and charts from facts you have: Mermaid for how things connect, and the runtime's supported charts or Markdown tables for numbers. Never invent a number, and never draw or generate a picture of a screen you did not capture. Link only artifacts that exist.
