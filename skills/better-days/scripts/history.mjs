const correctionClues = String.raw`今後は|これからは|次から|次回から|前にも|毎回|\b(?:from now on|next time|I already said)\b`;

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
  const matches = await archive.grep(correctionClues, { ...scope, sources: ["user"], flags: "i", limit: 100 });
  for (const { session, entry, match } of matches) {
    leads.get(session)?.hints.push({ entry, match });
  }
  return [...leads.values()];
}
