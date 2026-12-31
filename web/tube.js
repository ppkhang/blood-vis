// YouTube: finds a song, by link or by name, and plays it in YouTube's own player.
/** The video a link points to, or null when it is not a YouTube link. */
export const videoIn = text => text.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/)?.[1] ?? null;

/** Up to eight videos for these words, as [{ id, title, by }]. The key goes in a header, so it stays out of addresses. */
export async function search(words, key) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: 8, q: words })}`, { headers: { 'X-Goog-Api-Key': key }, signal: AbortSignal.timeout(15000) });
  const got = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(`YouTube search failed: ${got.error?.message ?? res.status}`), { key: res.status === 400 || res.status === 401 });
  // Titles come written for HTML, with &amp; in them.
  const plain = t => new DOMParser().parseFromString(t, 'text/html').documentElement.textContent;
  return got.items.map(({ id, snippet }) => ({ id: id.videoId, title: plain(snippet.title), by: plain(snippet.channelTitle) }));
}

let api;
const load = () => api ??= new Promise((done, failed) => {
  window.onYouTubeIframeAPIReady = done;
  const s = Object.assign(document.createElement('script'), { src: 'https://www.youtube.com/iframe_api', onerror: () => { api = null; s.remove(); failed(new Error('YouTube could not be reached.')); } });
  document.head.append(s);
});
/** Puts the player for a video into `box` and starts it. `failed` is told if it stops working later. */
export async function player(id, box, failed) {
  await load();
  const frame = document.createElement('iframe');
  // This page only lets in frames that agree to be here, which YouTube's does not say. Such a frame gets in, but without any sign-in.
  frame.credentialless = true;
  frame.allow = 'autoplay; encrypted-media; fullscreen';
  frame.title = 'YouTube player';
  frame.src = `https://www.youtube.com/embed/${id}?${new URLSearchParams({ enablejsapi: 1, playsinline: 1, autoplay: 1, origin: location.origin })}`;
  box.replaceChildren(frame);
  return new Promise((done, no) => {
    const stop = m => { no(new Error(m)); failed(m); };
    setTimeout(() => no(new Error('YouTube took too long to answer.')), 15000);
    new YT.Player(frame, { events: {
      onReady: ({ target }) => { target.playVideo(); done(target); },
      onError: ({ data }) => stop(data === 101 || data === 150 ? 'This video may only be played on YouTube itself. Try another upload of the song.' : 'YouTube cannot play this video.'),
    } });
  });
}
