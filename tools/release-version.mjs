import { readFileSync } from "node:fs";

export function releaseVersion(previous, current) {
  for (const version of [previous, current]) {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
      throw new Error(`Expected a stable x.y.z version, got ${version}`);
    }
  }
  if (current === previous) return null;
  if (Bun.semver.order(current, previous) <= 0) {
    throw new Error(`VERSION must increase from ${previous}, got ${current}`);
  }
  return current;
}

if (import.meta.main) {
  const version = releaseVersion(process.argv[2], readFileSync("VERSION", "utf8").trim());
  if (version) console.log(`release=${version}`);
}
