// The filter buttons and the phone menu, shared by the portfolio and flash pages.
// window.FilterBar.connect(wrap, onPick) -> { start, select, setButtons }
//   onPick(key) runs whenever a button is chosen. start() applies ?filter=key from the address, or the active button.
//   setButtons([{ key, label, count }]) replaces the buttons (the flash page learns its tags after the feed loads).
(function () {
  function connect(wrap, onPick) {
    var toggle = wrap.querySelector('.filter-menu-toggle');
    var bar = wrap.querySelector('.filter-bar');
    var activeLabel = wrap.querySelector('.filter-active-label');

    function buttons() { return Array.prototype.slice.call(bar.querySelectorAll('.filter-btn')); }
    function find(key) { return buttons().filter(function (button) { return button.dataset.filter === key; })[0]; }

    function closeMenu() {
      bar.classList.remove('open');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    }

    function mark(button) {
      buttons().forEach(function (other) { other.classList.remove('active'); });
      button.classList.add('active');
      if (activeLabel) activeLabel.textContent = button.textContent.trim();
    }

    function choose(button) {
      mark(button);
      closeMenu();
      onPick(button.dataset.filter);
    }

    function select(key) {
      var button = find(key) || find(String(key).toLowerCase());
      if (!button) return false;
      choose(button);
      return true;
    }

    function start() {
      var wanted = new URLSearchParams(window.location.search).get('filter');
      if (wanted && select(wanted)) return;
      var active = bar.querySelector('.filter-btn.active');
      if (active) { mark(active); onPick(active.dataset.filter); }
    }

    function setButtons(filters) {
      var current = bar.querySelector('.filter-btn.active');
      var keep = current ? current.dataset.filter : '';
      bar.textContent = '';
      filters.forEach(function (filter, index) {
        var button = document.createElement('button');
        button.className = 'filter-btn' + (filter.key === keep || (!keep && index === 0) ? ' active' : '');
        button.type = 'button';
        button.dataset.filter = filter.key;
        button.appendChild(document.createTextNode(filter.label + ' '));
        var count = document.createElement('span');
        count.className = 'filter-count';
        count.textContent = filter.count;
        button.appendChild(count);
        bar.appendChild(button);
      });
      if (!bar.querySelector('.filter-btn.active') && bar.firstChild) bar.firstChild.classList.add('active');
      var now = bar.querySelector('.filter-btn.active');
      if (now && activeLabel) activeLabel.textContent = now.textContent.trim();
    }

    bar.addEventListener('click', function (event) {
      var button = event.target.closest('.filter-btn');
      if (button) choose(button);
    });
    if (toggle) {
      toggle.addEventListener('click', function () {
        var isOpen = bar.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(isOpen));
      });
    }
    return { start: start, select: select, setButtons: setButtons };
  }

  window.FilterBar = { connect: connect };
})();
