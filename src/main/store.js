const fs = require('node:fs');

module.exports = function createStore(file) {
  let data = { history: [], bookmarks: [] };
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(saved.history) && Array.isArray(saved.bookmarks)) data = saved;
    else throw new Error('bad format');
  } catch (e) {
    // битый файл не затираем молча, а откладываем в сторону
    if (e.code !== 'ENOENT') try { fs.renameSync(file, file + '.broken'); } catch {}
  }
  let timer;
  function flush() {
    clearTimeout(timer);
    try {
      fs.writeFileSync(file + '.tmp', JSON.stringify(data));
      fs.renameSync(file + '.tmp', file);
    } catch (e) { console.error('Не удалось сохранить данные:', e.message); }
  }
  const save = () => { clearTimeout(timer); timer = setTimeout(flush, 500); };

  return {
    data, flush,
    visit(url, title) {
      data.history = [{ url, title, at: Date.now() }, ...data.history.filter((h) => h.url !== url)].slice(0, 2000);
      save();
    },
    retitle(url, title) {
      for (const x of data.history) if (x.url === url) x.title = title;
      save();
    },
    toggleBookmark(url, title) {
      const i = data.bookmarks.findIndex((b) => b.url === url);
      if (i < 0) data.bookmarks.unshift({ url, title }); else data.bookmarks.splice(i, 1);
      save();
    },
    clearHistory() { data.history = []; save(); },
    suggest(q) {
      const s = String(q).toLowerCase().trim();
      if (!s) return [];
      const seen = new Set();
      return [...data.bookmarks, ...data.history]
        .filter((x) => (x.url + ' ' + x.title).toLowerCase().includes(s) && !seen.has(x.url) && seen.add(x.url))
        .slice(0, 6);
    },
  };
};
