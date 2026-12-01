// Fills the flash page from the public flash.json feed, using the portfolio gallery cards and lightbox.
// Feed shape: { version, updatedAt, event, items:[{ code, name, image, price, kind, sheet, status }] }
// All feed values are written with textContent / attributes (never innerHTML).
(function () {
  var root = document.getElementById('flashSections');
  var note = document.getElementById('flashNote');
  if (!root) return;

  var T = {};
  try { T = JSON.parse(root.getAttribute('data-text') || '{}'); } catch (error) { T = {}; }
  var SECTIONS = [
    { kind: 'repeatable', title: T.flashRepeatableTitle, sub: T.flashRepeatableSub },
    { kind: 'limited', title: T.flashLimitedTitle, sub: T.flashLimitedSub },
    { kind: 'one-off', title: T.flashUniqueTitle, sub: T.flashUniqueSub }
  ];
  var DEFAULT_INFO = T.flashInfoFallback || '';
  var feedUrl = new URL(root.getAttribute('data-feed'), window.location.href);

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  // Repeatables are never sold or held; unknown statuses count as available. Feed order is kept.
  function normalize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var kind = raw.kind === 'one-off' || raw.kind === 'limited' ? raw.kind : 'repeatable';
    var status = kind === 'one-off' && (raw.status === 'sold' || raw.status === 'hold') ? raw.status : 'available';
    var quantity = null, remaining = null;
    if (kind === 'limited') {
      quantity = whole(raw.quantity); remaining = whole(raw.remaining);
      if (remaining === 0 || raw.status === 'sold') status = 'sold';
    }
    var price = raw.price === '' || raw.price == null ? null : Number(raw.price);
    return {
      code: String(raw.code || ''), name: String(raw.name || ''), image: imageUrl(raw.image),
      price: price !== null && isFinite(price) ? price : null, kind: kind, status: status, quantity: quantity, remaining: remaining,
      tags: Array.isArray(raw.tags) ? raw.tags.map(function (t) { return String(t).toLowerCase(); }).filter(Boolean) : []
    };
  }

  // Filter buttons from the tags set in the app. Hidden when no design has a tag.
  function buildTagBar(items, onPick) {
    var counts = {};
    items.forEach(function (item) { item.tags.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; }); });
    var names = Object.keys(counts).sort();
    if (!names.length) return null;
    var bar = el('div', 'flash-tags'), buttons = [];
    function add(label, value) {
      var b = el('button', 'flash-tag-btn', label);
      b.type = 'button';
      b.addEventListener('click', function () { buttons.forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); onPick(value); });
      buttons.push(b); bar.appendChild(b);
      return b;
    }
    add(T.flashTagAll, '').classList.add('on');
    names.forEach(function (name) { add(name, name); });
    root.parentNode.insertBefore(bar, root);
    return bar;
  }

  function whole(value) { var n = Number(value); return value !== '' && value != null && isFinite(n) && n >= 0 ? Math.floor(n) : null; }

  function imageUrl(path) {
    if (!path) return null;
    try {
      var url = new URL(path, feedUrl);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
    } catch (error) { return null; }
  }

  function priceText(item) { return item.price === null ? '' : '$' + item.price; }
  function kindText(item) { return item.kind === 'one-off' ? T.flashLabelUnique : item.kind === 'limited' ? T.flashLabelLimited : T.flashLabelRepeatable; }
  function leftText(item) { return item.kind === 'limited' && item.status !== 'sold' && item.remaining !== null ? item.remaining + (item.quantity !== null ? ' ' + T.flashOf + ' ' + item.quantity : '') + ' ' + T.flashLeft : ''; }
  function statusText(item) { return item.status === 'sold' ? (item.kind === 'limited' ? T.flashLabelSoldOut : T.flashLabelSold) : item.status === 'hold' ? T.flashLabelHold : ''; }

  // Share: native share sheet where there is one, otherwise copy the link. The link opens this design.
  function shareUrl(item) { return window.location.href.split('#')[0] + '#' + encodeURIComponent(item.code); }
  function shareButton(item) {
    var b = el('button', 'flash-share');
    b.type = 'button'; b.setAttribute('aria-label', 'Share ' + item.code); b.setAttribute('data-copied', T.flashShare || '');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4M8.6 13.4l6.8 4"/></svg>';
    b.addEventListener('click', function (event) {
      event.stopPropagation();
      var url = shareUrl(item), title = (item.name || item.code) + ' - flash';
      if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
      var done = function () { b.classList.add('copied'); setTimeout(function () { b.classList.remove('copied'); }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link', url); });
      else window.prompt('Copy this link', url);
    });
    return b;
  }

  function card(item) {
    var article = el('article', 'gallery-item flash-item is-' + item.status);
    article.id = item.code;
    var open = el('button', 'gallery-open');
    open.type = 'button';
    open.setAttribute('aria-label', 'Open ' + item.code);
    if (item.image) {
      var img = el('img');
      img.src = item.image; img.alt = item.code + (item.name ? ' - ' + item.name : ''); img.loading = 'lazy';
      img.addEventListener('error', function () { img.remove(); open.insertBefore(el('span', 'flash-placeholder', item.code), open.firstChild); });
      open.appendChild(img);
    } else {
      open.appendChild(el('span', 'flash-placeholder', item.code));
    }
    open.appendChild(el('span', 'gi-shade'));
    var badges = el('span', 'gi-badges');
    badges.appendChild(el('span', 'gi-badge flash-kind-' + item.kind, kindText(item)));
    if (statusText(item)) badges.appendChild(el('span', 'gi-badge flash-status-' + item.status, statusText(item)));
    open.appendChild(badges);
    var label = el('span', 'gi-label');
    label.appendChild(el('span', 'gi-title flash-code', item.name || item.code));
    label.appendChild(el('span', 'gi-tag', [item.name ? item.code : '', priceText(item), leftText(item)].filter(Boolean).join(' / ')));
    open.appendChild(label);
    function openLightbox() {
      if (!item.image || !window.PortfolioLightbox) return;
      var caption = [item.name || item.code, item.name ? item.code : '', priceText(item), kindText(item), leftText(item), statusText(item)].filter(Boolean).join(' - ');
      window.PortfolioLightbox.open({ type: 'image', full: item.image, title: caption });
    }
    item.openLightbox = openLightbox;
    open.addEventListener('click', openLightbox);
    article.appendChild(open);
    article.appendChild(shareButton(item));
    return article;
  }

  function section(def, list) {
    var wrap = el('section', 'flash-section');
    var head = el('div', 'flash-head');
    head.appendChild(el('h2', '', def.title));
    head.appendChild(el('p', '', def.sub));
    wrap.appendChild(head);
    var grid = el('div', 'gallery flash-gallery');
    list.forEach(function (item) { grid.appendChild(card(item)); });
    wrap.appendChild(grid);
    return wrap;
  }

  function show(feed) {
    var raw = feed && Array.isArray(feed.items) ? feed.items : [];
    var items = raw.map(normalize).filter(Boolean);
    if (feed && feed.event) document.title = feed.event + ' / ' + document.title;
    var info = document.getElementById('flashInfo');
    var text = feed && typeof feed.info === 'string' && feed.info.trim() ? feed.info.trim() : DEFAULT_INFO;
    if (info) { info.textContent = text; info.hidden = false; }
    if (!items.length) { note.textContent = T.flashEmpty; return; }
    note.hidden = true;
    var mode = 0, button = el('button', 'scale-btn sort-btn');
    button.type = 'button';
    var MODES = [{ label: T.flashSortFeatured }, { label: T.flashSortLow, dir: 1 }, { label: T.flashSortHigh, dir: -1 }];
    var tag = '';
    var tagBar = buildTagBar(items, function (next) { tag = next; draw(); });
    function ordered(list) {
      var dir = MODES[mode].dir;
      if (!dir) return list;
      return list.slice().sort(function (x, y) {
        if (x.price === null && y.price === null) return 0;
        if (x.price === null) return 1;
        if (y.price === null) return -1;
        return (x.price - y.price) * dir;
      });
    }
    function draw() {
      Array.prototype.slice.call(root.querySelectorAll('.flash-section')).forEach(function (n) { n.remove(); });
      button.textContent = MODES[mode].label;
      SECTIONS.forEach(function (def) {
        var list = items.filter(function (item) { return item.kind === def.kind && (!tag || item.tags.indexOf(tag) !== -1); });
        if (list.length) root.appendChild(section(def, ordered(list)));
      });
    }
    button.addEventListener('click', function () { mode = (mode + 1) % MODES.length; draw(); });
    var bar = document.getElementById('scaleBar');
    if (bar) bar.insertBefore(button, bar.firstChild);
    else { var own = el('div', 'scale-bar'); own.appendChild(button); root.parentNode.insertBefore(own, root); }
    draw();
    openFromLink(items);
  }

  // A link ending in #CODE scrolls to that design and opens it.
  function openFromLink(items) {
    var code = decodeURIComponent((window.location.hash || '').slice(1));
    if (!code) return;
    var item = items.filter(function (i) { return i.code === code; })[0];
    if (!item) return;
    var node = document.getElementById(item.code);
    if (node) node.scrollIntoView({ block: 'center' });
    var shown = Array.prototype.slice.call(root.querySelectorAll('.flash-item')).filter(function (n) { return n.id === item.code; })[0];
    if (shown && shown.querySelector('.gallery-open')) shown.querySelector('.gallery-open').click();
  }

  fetch(feedUrl.href, { cache: 'no-cache' })
    .then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    })
    .then(show)
    .catch(function () { note.textContent = T.flashError; });
})();
