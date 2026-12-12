# Update upstream

Upstream is `https://github.com/arasan01/stack`, not Cursor's pstack. Start only at the current user's explicit request. If the user has already approved the exact content and destination, don't ask again. Get approval for any new edit or destination before proceeding.

For an upstream-only run, use the same prose review on the files to send. Do not rewrite already approved content without approval for the new wording. Report optional edits separately if the user asked to send the skill as is.

1. Use the signed-in owner or a collaborator with write access. Check `gh repo view arasan01/stack --json viewerPermission` or the equivalent native forge query. Proceed only for `WRITE`, `MAINTAIN`, or `ADMIN`. If you cannot confirm access, report the blocker. Do not fork or switch accounts.
2. Clone `https://github.com/arasan01/stack` into a fresh temporary directory. Read the clone's instructions and branch from its default branch. Put the approved files under `skills/<name>/` and update any existing skill in place. Include only the assets the skill needs. Exclude raw transcripts, secrets, and private details that do not belong in the skill. Leave the active checkout and local skill untouched. If the skill has not changed, do not bump the version or open a PR.
3. Bump the patch version unless the user or the clone's instructions specify otherwise. Set the same version in `VERSION`, `package.json`, `plugin.json`, and the stack entry in `.omp-plugin/marketplace.json`. Add a matching `## <version> - <title>` entry to `CHANGES.md`. Run `bun install --frozen-lockfile`, `bun run validate`, and `bun test tests/` in the clone.
4. Follow [Opening a PR](../../arasan01-mode/playbooks/opening-a-pr.md). Commit only the approved skill and version changes. Push the feature branch and open a PR against the default branch. Do not push to the default branch, merge, or publish a release. Report the version, check results, and PR URL.
