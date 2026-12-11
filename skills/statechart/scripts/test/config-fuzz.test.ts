import assert from "node:assert/strict";
import { test } from "node:test";
import { configText } from "../backends/cfg.ts";
import { readConfig } from "../frontends/config.ts";
import { readChecks } from "../frontends/spec.ts";

const SEED = 1;
const CONFIGS = 4000;
const KEYWORDS =
  "CONSTANT CONSTANTS CONSTRAINT CONSTRAINTS ACTION_CONSTRAINT ACTION_CONSTRAINTS INVARIANT INVARIANTS PROPERTY PROPERTIES INIT NEXT SPECIFICATION VIEW SYMMETRY TYPE TYPE_CONSTRAINT CHECK_DEADLOCK".split(
    " ",
  );
const ONE_NAME = ["INIT", "NEXT", "SPECIFICATION", "VIEW", "SYMMETRY", "TYPE", "TYPE_CONSTRAINT"];
const NAMES = [
  "Init",
  "Next",
  "Spec",
  "Inv",
  "TypeOK",
  "Live",
  "V",
  "x1",
  "_a",
  "INIT2",
  "Next_INIT",
];
const VALUES = [
  "0",
  "7",
  "TRUE",
  "m1",
  '"a b"',
  '"INVARIANT (* x"',
  '"\\\\* y *)"',
  '"\\""',
  "{}",
  "{1, 2}",
  '{"p", "q"}',
  "{m1, m2}",
];
const SPACES = [" ", " ", "\t", "  "];
const BREAKS = ["\n", "\n", "\r\n", "\r", "\n\n"];
const GAPS = [...SPACES, ...BREAKS, ""];
const ODD_SPACES = ["", "\u00a0", "\u2028", "\u2029", "\u0085"];
const COMMENTS = [
  "\\* CHECK_DEADLOCK FALSE\n",
  "\\* CHECK_DEADLOCK FALSE\r",
  "\\* CHECK_DEADLOCK FALSE\r\n",
  "(* CHECK_DEADLOCK FALSE *)",
  "(* (* INVARIANT Hidden *) CHECK_DEADLOCK FALSE *)",
  "(**)",
  '(* " *)',
];
const INSERTS = [
  "(* CHECK_DEADLOCK FALSE",
  "*)",
  '"open',
  ",",
  "=",
  "<-",
  "{",
  "1",
  "foo",
  "invariant",
  "ALIAS",
  "POSTCONDITION",
  "\\",
  '"a\\qb"',
];
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(random: () => number) {
  const int = (n: number) => Math.floor(random() * n);
  const pick = <T>(list: T[]) => list[int(list.length)];
  const section = (key: string) => {
    const out = [{ gap: pick(BREAKS), text: key }];
    const add = (text: string) => out.push({ gap: pick(SPACES), text });
    if (key === "CHECK_DEADLOCK") add(pick(["TRUE", "FALSE"]));
    else if (ONE_NAME.includes(key)) add(pick(NAMES));
    else if (!key.startsWith("CONSTANT")) for (let n = 1 + int(3); n--;) add(pick(NAMES));
    else
      for (let n = 1 + int(2); n--;) {
        const form = pick(["=", "<-", "<-[M]"]);
        add(pick(["N", "K", "S"]));
        add(form.slice(0, 2));
        if (form === "<-[M]") add("[M]");
        add(form === "=" ? pick(VALUES) : pick(NAMES));
      }
    return out;
  };
  const tokens = [];
  for (const key of pick([["SPECIFICATION"], ["INIT", "NEXT"]])) tokens.push(...section(key));
  for (let n = int(4); n--;) tokens.splice(pick([0, tokens.length]), 0, ...section(pick(KEYWORDS)));
  for (let n = int(3); n--;)
    tokens.splice(int(tokens.length + 1), 0, { gap: pick(GAPS), text: pick(COMMENTS) });
  const mutations = int(4);
  for (let n = mutations; n--;) {
    const kind = pick(["typo", "case", "space", "insert", "drop", "section"]);
    const t = tokens[int(tokens.length)];
    const at = int(tokens.length + 1);
    if (kind === "typo") {
      const k = int(t.text.length);
      t.text =
        t.text.slice(0, k) +
        pick(["", "E", "_", "0", ",", t.text[k] + t.text[k]]) +
        t.text.slice(k + 1);
    } else if (kind === "case")
      t.text = pick([t.text.toLowerCase(), t.text[0] + t.text.slice(1).toLowerCase()]);
    else if (kind === "space") t.gap = pick(ODD_SPACES);
    else if (kind === "insert")
      tokens.splice(at, 0, { gap: pick(GAPS), text: pick(pick([INSERTS, KEYWORDS])) });
    else if (kind === "drop" && tokens.length > 1) tokens.splice(at % tokens.length, 1);
    else if (kind === "section") tokens.splice(at, 0, ...section(pick(KEYWORDS)));
  }
  let text = "";
  for (const t of tokens) text += t.gap + t.text;
  return { text: `${text}\n`, mutated: mutations > 0 };
}

test(`${CONFIGS} configs from seed ${SEED} either round-trip or give a config error`, () => {
  const random = mulberry32(SEED);
  for (let i = 0; i < CONFIGS; i++) {
    const { text, mutated } = generate(random);
    const file = `case-${i}.cfg`;
    const where = `config ${i} of seed ${SEED}: ${JSON.stringify(text)}`;
    let config: ReturnType<typeof readConfig>;
    let checks: ReturnType<typeof readChecks>;
    try {
      config = readConfig({ file, text });
      checks = readChecks({ configFile: file, config });
    } catch (error) {
      assert.ok(error instanceof Error);
      if (!error.message.startsWith("TLC refuses"))
        assert.ok(mutated && error.message.startsWith("The command cannot read"), where);
      continue;
    }

    const roundTrip = readConfig({ file, text: configText(config.sections, []) });
    const written = readConfig({ file, text: configText(checks.written, []) });
    const { invariants, properties, checkDeadlock, sections, ...model } = config;
    const byLine = (input: typeof sections) =>
      input.map((section, i) => ({ ...section, line: i + 1 }));
    assert.deepEqual(roundTrip, { ...config, sections: byLine(sections) }, where);
    assert.deepEqual(
      written,
      { ...model, sections: byLine(checks.written), invariants: [], properties: [] },
      where,
    );
  }
});
