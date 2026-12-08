import { constants, copyFileSync } from "node:fs";
import { resolve } from "node:path";

const [baseline, project, ...extra] = process.argv.slice(2);
if (!/^[a-z]+(?:-[a-z]+)*$/.test(baseline ?? "") || !project || extra.length) {
  console.error("Usage: node init-design.mjs <baseline> <project-directory>");
  process.exit(2);
}

const source = new URL(`../designbook/baselines/${baseline}/DESIGN.md`, import.meta.url);
const destination = resolve(project, "DESIGN.md");
try {
  copyFileSync(source, destination, constants.COPYFILE_EXCL);
  console.log(`Created ${destination} from ${baseline}.`);
} catch (error) {
  if (error.code === "EEXIST") {
    console.log(`Kept ${destination}. Read the existing specification.`);
  } else {
    console.error(`Could not install ${baseline} at ${destination}: ${error.message}`);
    process.exitCode = 1;
  }
}
