/* PawVago YouTube teaser: shows the video's thumbnail and only loads YouTube's player when the
   visitor presses play, so the homepage stays fast. Without JavaScript the link opens YouTube. */
(() => {
  document.querySelectorAll('[data-yt-frame] [data-yt-id]').forEach(link => {
    // If the thumbnail cannot load, keep the dark frame and play button instead of a broken image.
    const img = link.querySelector('img');
    if (img) {
      const hide = () => { img.style.visibility = 'hidden'; };
      img.addEventListener('error', hide);
      if (img.complete && !img.naturalWidth) hide();
    }
    link.addEventListener('click', event => {
      const id = link.getAttribute('data-yt-id');
      if (!/^[\w-]{11}$/.test(id || '')) return;
      event.preventDefault();
      const frame = document.createElement('iframe');
      frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';
      frame.title = link.getAttribute('aria-label') || 'PawVago video';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      link.replaceWith(frame);
      frame.focus();
    });
  });
})();
