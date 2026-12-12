import { expect, test } from "bun:test";
import { releaseVersion } from "../tools/release-version.mjs";

test("only stable version increases produce a release", () => {
  expect(releaseVersion("1.0.2", "1.0.2")).toBeNull();
  expect(releaseVersion("1.0.9", "1.0.10")).toBe("1.0.10");
  expect(releaseVersion("1.9.9", "2.0.0")).toBe("2.0.0");
  expect(() => releaseVersion("1.0.10", "1.0.9")).toThrow(/increase/);
  for (const version of ["1.0", "1.0.03", "1.0.3-rc.1", "1.0.3\nrelease=x"]) {
    expect(() => releaseVersion("1.0.2", version)).toThrow(/stable/);
  }
});
