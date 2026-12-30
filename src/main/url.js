const isWeb = (u) => /^(https?:\/\/|about:blank$)/i.test(u);

function toUrl(input) {
  const s = String(input).trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (!/\s/.test(s)) {
    if (/^(localhost|127\.0\.0\.1)(:\d+)?([/?#]|$)/i.test(s)) return 'http://' + s;
    if (/^[^/?#:@]+\.[^/?#:@.]{2,}(:\d+)?([/?#]|$)/.test(s) || /^(\d{1,3}\.){3}\d{1,3}(:\d+)?(\/|$)/.test(s))
      return 'https://' + s;
  }
  return 'https://duckduckgo.com/?q=' + encodeURIComponent(s);
}
module.exports = { toUrl, isWeb };
