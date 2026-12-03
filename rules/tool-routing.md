---
alwaysApply: true
---

# Tool routing

Use `bash` only for real binaries, short fact pipelines, and tool commands exposed by the current OMP session. Examples of shell work include `git status`, `cargo test`, `python3 main.py`, `docker ps`, and `pytest`. Use a mounted tool command only through the invocation OMP advertises. It is still subject to that tool's approval policy.

Use the dedicated tools below when available and permitted. If a tool is not exposed, use another permitted dedicated tool or report the limitation. Do not use a shell substitute for these operations or bypass a denied approval.

- View a file or slice with `read`. Select lines with `path:120-180`, `path:120+150`, `path:-60`, or `path:12,40-52`. Never use `cat`, `head`, `tail`, `sed -n`, `awk`, `nl`, `cut`, `less`, or `more` for this.
- Find files with `glob`, for example `**/*.ext` or `dir/*.ts`. List a directory with `read`. Never use `find`, `fd`, or `ls -R` for this.
- Search file contents with `grep` for regex, `.gitignore`-aware search, and structured output. Never use `grep`, `rg`, `ag`, or `ack` in `bash` for this.
- Use a `py` or `js` cell in `eval` for inline code, computation, counting, aggregation, JSON shaping, and data inspection. Use `eval` for file metadata such as line counts, sizes, and duplicates. Imports and variables persist across cells. Never use `python3 -c`, Python heredocs, `node -e`, `jq`, `wc`, `sort`, `uniq`, `stat`, or `du` for these operations in `bash`.
- Create or overwrite a file with `write` and the full non-empty content. Change part of a file with `edit`. Never use `echo >`, `printf >`, `cat <<EOF >`, `tee`, `sed -i`, or `perl -i` for this. Do not use file writes to signal another agent or job. Use the documented agent or process interface.
- Start long-running services with `bash` and a `name`. Inspect them with `read` on `proc://<name>`.

## Blocked commands

If `bash` returns a `Blocked:` result that names a tool, use the named tool on the very next step, subject to its approval policy. If there is no permitted alternative, report the block. Do not retry the shell form or rephrase it as another shell command.
