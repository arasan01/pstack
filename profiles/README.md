# Native OMP overlay

[`arasan01.yml`](arasan01.yml) is an optional overlay based on arasan01's OMP settings. It targets OMP 19.4.2 and uses model selectors available on the source workstation. Run it from the checkout root, or pass an absolute path.

```sh
omp --config profiles/arasan01.yml
```

OMP applies the overlay for that invocation. It does not save the overlay values to your settings. Ordinary operations can still write sessions and save settings in their usual locations. The overlay leaves credentials, saved presets, model-role storage, setup state, update and reset policy, reporting consent, disabled agents and extensions, and Bash interception under your control.

Check model availability with `omp models --json --config profiles/arasan01.yml`. The overlay enables the native Advisor and selects `openai-codex/gpt-6.2-astra:medium` for it. Advisor reviews use a separate model request. A catalog entry does not prove that an actual request succeeds.

The overlay enables composer predictions. OMP sends an additional billed request to the active model after each completed turn when this setting is on.

See [live qualification](../docs/verification.md). The harness uses temporary overlays and never switches a saved preset or writes your global configuration.
