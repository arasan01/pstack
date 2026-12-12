import { expect, test } from "bun:test";
import { findHistory } from "../skills/better-days/scripts/history.mjs";

function archiveWith(turns) {
  return {
    sessions: () => [{ id: "a", title: "Export" }, { id: "b", title: "Review" }],
    search: (query) => [{ id: "a", title: query }],
    grep(pattern, { flags, sources }) {
      const regex = new RegExp(pattern, flags);
      return turns.flatMap(({ session, entry, role = "user", text }) => {
        const match = text.match(regex)?.[0];
        return match && sources.includes(role) ? [{ session, entry, match }] : [];
      });
    },
  };
}

test("finds reuse and recurring failures across languages without dropping sessions with no hints", async () => {
  const archive = archiveWith([
    { session: "a", entry: 1, text: "他のプロジェクトでも使えるようにしたい" },
    { session: "a", entry: 2, text: "Make it reusable" },
    { session: "a", entry: 3, text: "何度も失敗している" },
    { session: "a", entry: 4, text: "This keeps failing" },
    { session: "b", entry: 5, text: "毎回", role: "assistant" },
    { session: "b", entry: 6, text: "This failed once" },
  ]);
  const [first, second] = await findHistory(archive);
  expect(first.hints.map(hint => hint.entry)).toEqual([1, 2, 3, 4]);
  expect(second.hints).toEqual([]);
});

test("one turn contributes one lead even if the user repeats a correction", async () => {
  const archive = archiveWith([
    { session: "a", entry: 1, text: "毎回" },
    { session: "a", entry: 1, text: "前にも" },
    { session: "a", entry: 2, text: "次回から" },
    { session: "b", entry: 1, text: "I already said" },
  ]);
  const leads = await findHistory(archive, { topic: "Export" });
  expect(leads).toEqual([{ id: "a", title: "Export", hints: [
    { entry: 1, match: "毎回" },
    { entry: 2, match: "次回から" },
  ] }]);
});

test("a broad lesson still requires a bounded history search", async () => {
  await expect(findHistory({}, { project: "*" })).rejects.toThrow("Search one project at a time.");
});
