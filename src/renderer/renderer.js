const $ = (id) => document.getElementById(id);
const api = window.browser;
const address = $('address');
let state, items = [], picked = -1, query = 0;

function el(tag, text, onclick) {
  const n = document.createElement(tag);
  n.textContent = text;
  if (onclick) n.onclick = onclick;
  return n;
}

function render() {
  $('tabs').replaceChildren(...state.tabs.map((t) => {
    const box = el('div', '');
    box.className = 'tab' + (t.id === state.activeId ? ' on' : '');
    const name = el('button', (t.loading ? '⏳ ' : '') + t.title, () => api.send('switch', t.id));
    name.title = t.title;
    box.append(name, el('button', '×', () => api.send('close', t.id)));
    return box;
  }), el('button', '+', () => api.send('new')));
  if (document.activeElement !== address) address.value = state.url;
  $('back').disabled = !state.canBack;
  $('forward').disabled = !state.canForward;
  $('bookmark').textContent = state.bookmarked ? '★' : '☆';
  $('error').hidden = !state.error;
  $('reason').textContent = `${state.url}: ${state.error}`;
  $('home').hidden = !!(state.url || state.error);
  for (const key of ['bookmarks', 'recent'])
    $(key).replaceChildren(...(state[key].length
      ? state[key].map((x) => el('button', x.title || x.url, () => api.send('go', x.url)))
      : [el('p', 'Пока пусто')]));
}

function showSuggestions(list) {
  items = list; picked = -1;
  $('suggestions').replaceChildren(...list.map((x) => {
    const li = el('li', x.title || x.url);
    li.append(el('small', x.url));
    li.onmousedown = () => go(x.url);
    return li;
  }));
  api.send('rows', list.length);
}

function go(text) {
  query++;
  showSuggestions([]);
  address.blur();
  api.send('go', text);
}

address.oninput = async () => {
  const n = ++query;
  const list = await api.suggest(address.value);
  if (n === query) showSuggestions(list);
};
address.onkeydown = (e) => {
  if (e.key === 'Enter') go(items[picked]?.url ?? address.value);
  else if (e.key === 'Escape') { showSuggestions([]); address.value = state.url; address.select(); }
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) {
    e.preventDefault();
    picked = (picked + (e.key === 'ArrowDown' ? 1 : picked < 0 ? 0 : -1) + items.length) % items.length;
    [...$('suggestions').children].forEach((li, i) => li.classList.toggle('on', i === picked));
  }
};
address.onfocus = () => address.select();
address.onblur = () => { query++; showSuggestions([]); };

for (const id of ['back', 'forward', 'reload', 'bookmark']) $(id).onclick = () => api.send(id);
$('retry').onclick = () => api.send('reload');
$('clear').onclick = () => api.send('clearHistory');
api.onState((s) => { state = s; render(); });
api.onFocusAddress(() => { address.value = state?.url ?? ''; address.focus(); address.select(); });
api.send('ready');
