(() => {
  'use strict';
  const formatId = 'mix-booth-playlist/v1';
  const extension = '.mixbooth.json';
  const columns = ['#', 'Title', 'Artist', 'BPM', 'Key', 'Time'];

  function time(seconds) {
    const total = Math.floor(Math.max(0, seconds || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  function textTable(playlist, library) {
    const page = document.implementation.createHTMLDocument(playlist.name);
    page.documentElement.lang = 'en';
    const charset = page.createElement('meta');
    charset.setAttribute('charset', 'utf-8');
    page.head.prepend(charset);
    const heading = page.createElement('h1');
    heading.textContent = playlist.name;
    const table = page.createElement('table');
    const header = table.createTHead().insertRow();
    for (const label of columns) {
      const cell = page.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      header.append(cell);
    }
    const body = table.createTBody();
    playlist.tracks.forEach((id, i) => {
      const track = library.get(id);
      const row = body.insertRow();
      const values = [i + 1, track?.title || `Missing track (${id})`, track?.artist || '', track?.bpm || '', track?.key || '', track ? time(track.duration) : ''];
      for (const value of values) row.insertCell().textContent = value;
    });
    page.body.append(heading, table);
    return `<!doctype html>\n${page.documentElement.outerHTML}`;
  }

  function encode(playlist, library, output) {
    const name = playlist.name.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').slice(0, 100) || 'playlist';
    if (output === 'html') return {name: `${name}.html`, data: textTable(playlist, library), type: 'text/html;charset=utf-8'};
    const tracks = playlist.tracks.map(id => {
      const track = library.get(id);
      return track ? {id, title: track.title, artist: track.artist} : {id};
    });
    const data = `${JSON.stringify({format: formatId, name: playlist.name, tracks}, null, 2)}\n`;
    return {name: `${name}${extension}`, data, type: 'application/json'};
  }

  async function read(file, library) {
    if (!file?.name.toLowerCase().endsWith(extension)) throw new Error(`Choose a ${extension} file.`);
    let input;
    try {
      input = JSON.parse(await file.text());
    } catch {
      throw new Error('Could not read the playlist file as JSON.');
    }
    if (input?.format !== formatId || typeof input.name !== 'string' || !input.name.trim()
      || !Array.isArray(input.tracks) || !input.tracks.every(track => typeof track?.id === 'string' && track.id)) {
      throw new Error('The file is not a Mix Booth playlist.');
    }
    const ids = new Set();
    let missing = 0;
    let firstMissing;
    for (const {id, title} of input.tracks) {
      if (ids.has(id)) continue;
      ids.add(id);
      if (!library.has(id)) {
        missing++;
        firstMissing ??= typeof title === 'string' && title ? title : id;
      }
    }
    if (missing) {
      throw new Error(`Import stopped. ${missing} ${missing === 1 ? 'track is' : 'tracks are'} missing, starting with “${firstMissing}”. Import the audio into Track Collection first.`);
    }
    return {name: input.name.trim(), ids: [...ids]};
  }

  window.MixBooth.playlistFile = Object.freeze({extension, encode, read});
})();
