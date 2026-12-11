#!/usr/bin/env bun
import assert from "node:assert/strict";
import { mkdirSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isolatedEnvironment, makeWorkspace, requireSuccess, run } from "./smoke/runner.mjs";
import { agentSkills } from "./validate-package.mjs";

const repo = fileURLToPath(new URL("..", import.meta.url));
const fixture = makeWorkspace();
try {
  const env = isolatedEnvironment(fixture.root);
  env.CODEX_HOME = join(fixture.root, "Codex home");
  mkdirSync(env.CODEX_HOME);
  delete env.OPENAI_API_KEY;
  delete env.CODEX_API_KEY;
  const cwd = fixture.workspace;
  const codex = async (args, options) => requireSuccess(await run(process.env.CODEX_BIN ?? "codex", args, {
    cwd, env, timeoutMs: 20000, ...options,
  }), `codex ${args[0]}`);
  await codex(["plugin", "marketplace", "add", repo]);
  await codex(["plugin", "add", "pstack@pstack"]);

  const requests = [
    { id: 1, method: "initialize", params: { clientInfo: { name: "pstack-smoke", version: "1" }, capabilities: { experimentalApi: true } } },
    { method: "initialized" },
    { id: 2, method: "skills/list", params: { cwds: [cwd] } },
    { id: 3, method: "hooks/list", params: { cwds: [cwd] } },
  ];
  const replies = new Map();
  let offset = 0;
  await codex(["app-server", "--stdio"], {
    input: requests.map(request => JSON.stringify(request)).join("\n") + "\n",
    waitForOutput(text) {
      for (let end; (end = text.indexOf("\n", offset)) !== -1; offset = end + 1) {
        const reply = JSON.parse(text.slice(offset, end));
        if (reply.error) throw new Error(reply.error.message);
        if (reply.id) replies.set(reply.id, reply.result);
      }
      return replies.has(2) && replies.has(3);
    },
  });
  const skills = replies.get(2).data[0];
  const hooks = replies.get(3).data[0];
  assert.deepEqual(skills.errors, []);
  assert.deepEqual(hooks.errors, []);
  const home = realpathSync(env.CODEX_HOME);
  const installed = skills.skills.filter(skill => skill.enabled && skill.path.startsWith(`${home}/`) && skill.path.includes("/pstack/"));
  const names = installed.map(skill => dirname(skill.path).split("/").pop()).sort();
  assert.deepEqual(names, agentSkills(join(repo, "skills")).map(skill => skill.name));
  const root = dirname(dirname(dirname(installed[0].path)));
  const start = hooks.hooks.find(hook => hook.eventName === "sessionStart" && hook.sourcePath.startsWith(`${root}/`));
  assert.ok(start, `SessionStart not discovered: ${JSON.stringify(hooks)}`);
  console.log(`Codex: ${names.length} installed skills, SessionStart (${start.trustStatus})`);
} finally {
  fixture.dispose();
}
