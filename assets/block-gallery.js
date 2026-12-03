// Opens gallery pictures in the site lightbox, starting at the one clicked.
// Pages without a lightbox keep the plain link to the picture.
document.addEventListener('click', event => {
  const link = event.target.closest('.photo-block .photo-open');
  if (!link || !window.PortfolioLightbox || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  const block = link.closest('.photo-block');
  const links = Array.from(block.querySelectorAll('.photo-open'));
  const start = links.indexOf(link);
  const slides = links.slice(start).concat(links.slice(0, start)).map(entry => ({
    type: 'image',
    full: entry.getAttribute('href'),
    title: block.dataset.title
  }));
  window.PortfolioLightbox.open({ type: 'gallery', title: block.dataset.title, galleryItems: slides });
});
