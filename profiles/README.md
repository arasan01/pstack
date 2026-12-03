# arasan01's OMP configuration

[`arasan01.yml`](arasan01.yml) is a copy of arasan01's `~/.omp/agent/config.yml` for restoring the same preferences on another computer. Installing pstack does not load this file or change your OMP configuration.

## Restore the settings on another computer

1. Complete OMP setup on the new computer.
2. Back up any existing `~/.omp/agent/config.yml`, then copy `arasan01.yml` there as `config.yml`. If you use a named profile or custom agent directory, use its `config.yml` instead.
3. Set up provider credentials, marketplace registrations, and any `WATCHDOG.yml` rosters separately. Run `omp models --json` to check whether the configured models are available.

`marketplace.autoUpdate: auto` enables automatic updates for installed marketplace plugins. `update.auto: true` enables automatic updates for OMP itself.
