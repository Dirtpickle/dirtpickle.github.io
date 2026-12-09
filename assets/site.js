(function () {
  const items = window.PORTFOLIO_ITEMS || [];
  const filters = window.PORTFOLIO_FILTERS || [];
  const gallery = document.querySelector('.gallery:not(.flash-gallery)');
  const filterWrap = document.querySelector('.filter-wrap:not(.flash-filter)');

  function itemMatches(item, filter) {
    if (filter === 'all') return true;
    if (filter === 'tattoo') return item.isTattoo;
    if (item.isTattoo) return false;
    if (filter === 'featured') return item.featured;

    const filterConfig = filters.find(entry => entry.key === filter);
    const mappedTags = filterConfig && Array.isArray(filterConfig.tags) ? filterConfig.tags : [filter];
    const itemTerms = item.filterTerms || [];

    return mappedTags.some(tag => itemTerms.includes(String(tag).toLowerCase()));
  }

  function applyFilter(filter) {
    const cards = gallery ? Array.from(gallery.querySelectorAll('.gallery-item')) : [];
    cards.forEach(card => {
      const item = items[Number(card.dataset.index)];
      const shouldShow = itemMatches(item, filter);
      card.hidden = !shouldShow;
    });
  }

  if (filterWrap && window.FilterBar) window.FilterBar.connect(filterWrap, applyFilter).start();

  if (gallery) {
    gallery.addEventListener('click', event => {
      const card = event.target.closest('.gallery-item');
      if (!card) return;
      const item = items[Number(card.dataset.index)];
      if (item.linkUrl) {
        window.location.href = item.linkUrl;
        return;
      }
      if (window.PortfolioLightbox) window.PortfolioLightbox.open(item);
    });
  }

  document.querySelectorAll('.game-play').forEach(button => {
    button.addEventListener('click', () => {
      const index = button.dataset.gameIndex;
      const cover = document.getElementById(`game-cover-${index}`);
      const frame = document.getElementById(`game-frame-${index}`);
      if (!frame) return;

      const src = frame.dataset.src;
      if (src && !frame.src) frame.src = src;
      if (cover) cover.hidden = true;
      frame.classList.add('is-active');
    });
  });
})();
