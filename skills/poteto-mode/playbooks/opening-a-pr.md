### Opening a PR

Use this playbook only when the user or an accepted delivery plan authorizes opening a PR. For a draft description or an edit to an existing PR, use `/skill:make-pr-easy-to-review` and stop at the requested output.

**Prepare the change.** Confirm the target repository, base, head, and intended changes. Keep unrelated tracked and untracked work intact. Use isolated checkouts or disjoint paths for concurrent writers. Reconcile their work before integrating. Do not rewrite existing history just to open a PR.

Run `skill:deslop` before committing and `skill:no-comments` before review. Satisfy the selected workflow's independent correctness-review gate. Opening a PR alone does not require an extra `skill:interrogate` run.

**Write the title and body.** Use `/skill:make-pr-easy-to-review` for the [shared writing guidance](../../make-pr-easy-to-review/SKILL.md#write-the-title-and-body). Supply the actual base-to-head diff, author intent, and verification results. Reuse a prepared draft if it still matches the revision. Keep publication in this playbook.

**Publish and read back.** Resolve the forge once. Use `gh` unless the installed Origin CLI resolves the repository. Record any fallback and never require `gt`. Prefer the native PR tool for supported operations, using only its documented schema. Use the resolved forge for authorized operations the native tool cannot perform.

Choose the publication state before creating the PR:

- **Draft PR requested.** Use `gh pr create --draft` or the selected tool's documented draft option. If the tool cannot create a draft, return the proposed text and report the limitation. Do not publish a ready PR as a substitute.
- **Ready PR.** Unless the user requested a draft, use the native ready setting, `--status open` with Origin, or omit `--draft` with `gh`. Correct an unintended draft only when ready publication was authorized.

Read back the title, body, base, head, and status. If any differ from the requested result, report the discrepancy with the URL rather than claiming success.

Branch independent changes from trunk. Stack dependent follow-ups by base branch, with each child targeting its parent and the root targeting trunk. The topology owner coordinates changes under [Merge and restack safety](../references/merge-safety.md). After a parent lands, prepare only its next child through [Shipping](shipping.md).

**Post the URL.** Opening a PR does not start [Babysit](babysit.md). Keep building the requested phase or stack, or return to the parent at the assigned handoff. An Autopilot owner whose brief includes babysitting starts it after the code-ready report and stops at merge-ready or STACK-READY as specified by its playbook. No PR tool grants landing authority.
