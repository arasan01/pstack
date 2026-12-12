const correctionClues = String.raw`今後は|これからは|次から|次回から|前にも|毎回|\b(?:from now on|next time|I already said)\b`;
const reuseClues = String.raw`汎用|再利用|使い回|(?:他|ほか|別)の(?:案件|作業|プロジェクト)でも|\b(?:reusable|across projects|other projects)\b`;
const recurrenceClues = String.raw`(?:何度も|なんども|繰り返し|また)(?:同じ)?(?:失敗|エラー|ミス)|再発|\b(?:keeps? failing|failed again|same (?:error|failure|mistake))\b`;
const clues = [correctionClues, reuseClues, recurrenceClues].join("|");

export async function findHistory(archive, { project, since = "14d", until, topic } = {}) {
  if (project === "*") throw new Error("Search one project at a time.");

  const scope = { project, since, until, silent: true };
  const query = topic?.trim();
  const sessionOptions = { ...scope, limit: 20 };
  const sessions = query
    ? await archive.search(query, sessionOptions)
    : await archive.sessions(sessionOptions);
  if (!sessions.length) return [];

  const leads = new Map(sessions.map(({ id, title }) => [id, { id, title, hints: [] }]));
  const matches = await archive.grep(clues, { ...scope, sources: ["user"], flags: "i", limit: 100 });
  for (const { session, entry, match } of matches) {
    const hints = leads.get(session)?.hints;
    if (!hints || (entry != null && hints.some(hint => hint.entry === entry))) continue;
    hints.push({ entry, match });
  }
  return [...leads.values()];
}
