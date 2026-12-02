// Bible sources (v0.18): which books the player wants the game to reference.
//   kjv    - King James only
//   kjvweb - King James and the World English Bible (WEB)
//   all    - King James, WEB and the Ethiopian Bible (Jubilees and 1 Enoch)
// Used by the server (require) and the page (window.Sources).
(function (root) {
  const LEVELS = {
    kjv: { name: 'King James only', versions: ['KJV'], eth: false },
    kjvweb: { name: 'King James and WEB', versions: ['KJV', 'WEB'], eth: false },
    all: { name: 'King James, WEB and the Ethiopian Bible', versions: ['KJV', 'WEB', 'ETH'], eth: true },
  };
  const DEFAULT_NEW = 'kjvweb'; // new players
  const DEFAULT_OLD = 'all';    // players from before v0.18 keep what they had

  const level = (s) => LEVELS[s] || LEVELS[DEFAULT_OLD];
  const eth = (s) => level(s).eth;
  const BOOKS = /Jubilees|1 Enoch|Book of Enoch|Ethiopian/;

  // "Genesis 5:4; Jubilees 4:1, 9" -> "Genesis 5:4"
  function refs(text, s) {
    if (text == null || eth(s)) return text;
    return String(text).split(/;\s*/).filter((p) => !BOOKS.test(p)).join('; ');
  }

  // Take Ethiopian Bible references out of a piece of text:
  // "(Genesis 4:8–16; the year 99 is from Jubilees 4:2)" -> "(Genesis 4:8–16)",
  // "(timing from Jubilees 4:1)" -> gone, and any sentence that names the books -> gone.
  function text(t, s) {
    if (t == null || eth(s)) return t;
    let out = String(t).replace(/\s*\(([^()]*)\)/g, (m, inner) => {
      if (!BOOKS.test(inner)) return m;
      const kept = inner.split(/;\s*/).filter((p) => !BOOKS.test(p)).join('; ');
      return kept ? ` (${kept})` : '';
    });
    const sentences = out.split(/(?<=[.!?][”"’]?)\s+(?=[A-Z“"(])/);
    out = sentences.filter((x) => !BOOKS.test(x)).join(' ').trim();
    return out;
  }

  const api = { LEVELS, DEFAULT_NEW, DEFAULT_OLD, level, eth, refs, text, BOOKS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sources = api;
})(typeof window !== 'undefined' ? window : this);
