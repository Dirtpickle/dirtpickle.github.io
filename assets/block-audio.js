// Only one track plays at a time.
document.addEventListener('play', event => {
  if (event.target.tagName !== 'AUDIO') return;
  document.querySelectorAll('.audio-block audio').forEach(audio => {
    if (audio !== event.target) audio.pause();
  });
}, true);
