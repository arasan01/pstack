#!/usr/bin/env bash
set -euo pipefail

tag="v${VERSION:?}"
asset="stack-$VERSION.zip"
archive="${RUNNER_TEMP:?}/$asset"
[[ $(git rev-parse HEAD) == "${GITHUB_SHA:?}" && $(git show HEAD:VERSION) == "$VERSION" ]]
if git show-ref --verify --quiet "refs/tags/$tag"; then
  if [[ $(git rev-parse "refs/tags/$tag^{commit}") != "$GITHUB_SHA" ]]; then
    echo "$tag already points to a different commit" >&2
    exit 1
  fi
fi

git archive --format=zip --output="$archive" HEAD -- \
  plugin.json skills hooks assets/stack-icon.png 'LICENSE*' 'NOTICE*'
unzip -tq "$archive"
unzip -p "$archive" plugin.json | jq -e --arg version "$VERSION" \
  '.name == "stack" and .version == $version' >/dev/null
unzip -tq "$archive" hooks/hooks.json skills/arasan01-help/SKILL.md skills/arasan01-mode/SKILL.md

if release=$(gh release view "$tag" --json isDraft,assets 2>"$RUNNER_TEMP/release-error"); then
  if jq -e '.isDraft' <<<"$release" >/dev/null; then
    echo "Inspect the existing draft for $tag before retrying" >&2
    exit 1
  fi
  [[ $(git rev-parse "refs/tags/$tag^{commit}") == "$GITHUB_SHA" ]]
  if jq -e --arg asset "$asset" 'any(.assets[]; .name == $asset)' <<<"$release" >/dev/null; then
    echo "$asset already published"
  else
    gh release upload "$tag" "$archive"
  fi
elif grep -Fxq 'release not found' "$RUNNER_TEMP/release-error"; then
  gh release create "$tag" "$archive" --target "$GITHUB_SHA" --title "$tag" --generate-notes
else
  cat "$RUNNER_TEMP/release-error" >&2
  exit 1
fi
