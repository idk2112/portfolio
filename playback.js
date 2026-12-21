// Play in view while visible. Respect manual pauses and reduced motion.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const paused = new WeakSet();
const videos = document.querySelectorAll('main video');
const observer = new IntersectionObserver(entries => {
  for (const {target: video, intersectionRatio} of entries) {
    if (intersectionRatio < .2) {
      video.pause();
    } else if (intersectionRatio >= .65 && !reduced.matches && !paused.has(video)) {
      video.play().catch(() => {});
    }
  }
}, {threshold: [0, .2, .65]});
for (const video of videos) {
  video.addEventListener('error', () => video.classList.add('failed'));
  video.addEventListener('pause', () => {
    const box = video.getBoundingClientRect();
    if (box.top < innerHeight - box.height * .2 && box.bottom > box.height * .2) paused.add(video);
  });
  video.addEventListener('play', () => paused.delete(video));
  observer.observe(video);
}
reduced.addEventListener('change', () => { if (reduced.matches) videos.forEach(v => v.pause()); });

