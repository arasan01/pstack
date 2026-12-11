---
name: technical-writing
description: "Write or review docs, RFCs, readmes, PR descriptions, and commit messages. Turn internal notes into audience-specific updates, such as customer notices. Use for /skill:technical-writing."
---

# Technical writing

Identify what the reader needs to do or decide. For a review, point to the passage that could lead to a wrong action and explain why. For a draft, return the requested text. Writing a procedure does not authorize running it.

When turning internal notes into a message, identify the audience and purpose. Include only what the recipient needs and the sender may share. For an outage notice, explain the affected features, any workaround, and the next update if known. Leave out internal debate and unconfirmed causes.

Check claims against the relevant version of the code, interface, or specification. Distinguish proposed behavior from current behavior and expected results from observed results. Keep conditions, units, negation, and the strength of requirements intact. "Clients may retry reads" does not mean "Retry every request."

- Cut every word that does no work.
- Use the short, everyday word: "use", not "utilize".
- When a rule makes a sentence worse, fix the sentence another way or leave it alone.
- Write the real symbol, file, flag, or command name, not a synonym or a description of it.
- Use familiar words. Explain a named pattern the first time you use it.

## Vary the rhythm

- Mix sentence lengths. Split the sentence that carries two thoughts. Keep the long sentence that carries one.
- Have a view in explanation. Keep reference dry.
- Be specific. Not "schema changes can cause issues" but "a column rename fails the build".

## Pick the mode first (Diátaxis)

Choose one mode per reader task. Split and link unrelated tasks. For a README or RFC with a required structure, apply the modes by section. Keep a warning with the step it guards.

- **Tutorial: learning by doing.** Say what the learner will build. Give each step a visible result and say what to look for. Keep explanations to a clause and a link.
- **How-to: steps to a goal.** Give the actions a competent reader needs. Include branches where the steps differ. Name the guide after the task.
- **Reference: facts for lookup.** Describe the subject without advice. Follow its structure and cover it completely.
- **Explanation: understanding and why.** Keep to one topic. Explain decisions, constraints, alternatives, and history. This is the place for a point of view.

## Write sentences to the reader (Google developer style)

Apply English grammar and punctuation rules to English prose. For other languages, follow the reader's conventions and the publication's style.

- Talk to the reader as "you", in the present tense.
- Say who does what. Passive is fine only when the actor is unknown or beside the point.
- Write instructions as commands. Put the condition before the instruction and the common case first.
- No buzzwords, no figurative language, no "please", and never "simply", "easy", or "quickly" in a procedure.
- Skip preambles. Use parallel wording for comparable choices so the difference is easy to spot.
- Link with words that say where the link goes.
- Headings carry the point, in sentence case. One h1 per page, no skipped levels.
- Numbered lists for sequences, bullets for everything else. Introduce a list with a complete sentence. Keep items parallel.
- Code goes in code font. UI elements go in bold. Use serial commas. Drop "etc.".

## Make statements load one at a time (STE rules)

- One instruction per sentence. One thought per sentence everywhere else.
- Review instructions over 20 words and other sentences over 25. Split only if the condition still clearly governs the action.
- Put the warning or condition before the step it guards.
- Keep "the" and "a".
- Give each word one meaning, and pick one word per action.
- Write procedures as direct commands, never as narration and never in the passive.
- Replace an ambiguous "-ing" clause with the actor and verb. Keep established terms such as "connection pooling".

## Leave no sentence open to two readings (Global English)

- Keep words like "only" and "not" next to the word they change.
- Break up long noun strings.
- Make every "it", "they", and "this" point at one obvious thing. Never use "this" or "which" to point at a whole clause.
- Don't drop verbs, or the small words that show structure, such as "that".
- Repeat the article in a series when it prevents a misread. Say which parts "and" or "or" joins.
- Use periods, not semicolons or em dashes. No slashes, and no "(s)". Make text in parentheses a full grammatical unit.
- Call each thing by one name, everywhere.
- Skip idioms, colloquialisms, Latin abbreviations, and metaphors.

## Voice and repo specifics

- Apply `/skill:unslop` to remove filler and distracting formatting. Keep uncertainty that the evidence warrants.
- Use `/skill:make-pr-easy-to-review` for PR descriptions. Follow the repository's template and language. Keep the change and verification readable in under a minute. Link only to supporting evidence reviewers can access and you may share. Never paste private logs.
- Apply the sentence rules to commit messages. Keep required prefixes and trailers. Drafting text does not authorize publishing a PR or changing history.
- Follow the product's copy guidelines for UI strings.
- Preserve literal examples and valid syntax. Use tabs for indentation unless the language or project requires spaces. Write real paths. For counts and directory trees, include the command that reproduces them at the documented revision. Refresh them before landing.
