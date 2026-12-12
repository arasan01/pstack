import path from "node:path";

export function codexDiscovery(home, skills, hooks, paths = path) {
  const { basename, dirname, isAbsolute, join, relative, sep } = paths;
  const installed = skills.filter(skill => {
    if (!skill.enabled) return false;
    const local = relative(home, skill.path);
    return !isAbsolute(local) && !local.startsWith(`..${sep}`) && local.split(sep).includes("pstack");
  });
  const names = installed.map(skill => basename(dirname(skill.path))).sort();
  const start = installed.length ? hooks.find(hook => {
    const root = dirname(dirname(dirname(installed[0].path)));
    return hook.eventName === "sessionStart" && relative(root, hook.sourcePath) === join("hooks", "hooks.json");
  }) : undefined;
  return { names, start };
}
