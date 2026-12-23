// Adressen (#/rute/arg?x=y): læses og skrives her – uden sideeffekter, så siderne kan importere den uden at starte appen igen.
// (Før importerede siderne setQuery fra app.js, men index.html indlæser app.js?v=1 – en anden adresse og dermed et ekstra eksemplar
// af hele appen, som tegnede menuen og siden igen.)
export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').map(decodeURIComponent);
  return { route: parts[0] || '', args: parts.slice(1), q: Object.fromEntries(new URLSearchParams(qs || '')) };
}
export function setQuery(q, replace = true) {
  const { route, args } = parseHash();
  const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v != null && v !== '' && v !== false)).toString();
  const url = '#/' + [route, ...args].map(encodeURIComponent).join('/') + (qs ? '?' + qs : '');
  if (replace) history.replaceState(null, '', url); else location.hash = url;
}
