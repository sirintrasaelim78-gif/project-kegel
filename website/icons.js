const paths = {
  circle: 'M12 3a9 9 0 1 0 9 9A9 9 0 0 0 12 3 M12 7a5 5 0 1 0 5 5',
  flask: 'M9 3h6 M10 3v7l-6 9a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2l-6-9V3 M7.5 14h9',
  chart: 'M4 4v16h16 M9 15v-3 M14 15V6 M19 15V9',
  book: 'M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  help: 'M12 3a9 9 0 1 0 9 9A9 9 0 0 0 12 3 M9.6 9a2.5 2.5 0 0 1 4.9.5c0 2-2.5 2.5-2.5 4M12 17h.01',
  github:
    'M9 21v-3.5C4 19 4 15.25 2 15 M15 21v-3.5q0-1.3-.9-2C18 15 21 14 21 9a5 5 0 0 0-1.6-3.7Q20 3.6 19.3 2 17 2 15 3.5a14 14 0 0 0-6 0Q6 2 4.7 2q-.7 1.6-.1 3.3A5 5 0 0 0 3 9q0 6 7 6.5-.95.9-1 2',
  sliders: 'M3 7h3m4 0h11M3 17h11m4 0h3 M8 5a2 2 0 1 0 .01 0 M16 15a2 2 0 1 0 .01 0',
  down: 'm6 9 6 6 6-6',
  close: 'M6 6l12 12M18 6 6 18',
  play: 'M6 4.8q0-2.1 2-1l12 7q2 1.2 0 2.4l-12 7q-2 1.1-2-1Z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  reset: 'M3 4v6h6 M3 10a9 9 0 1 1 1 7',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5 M21 10l-5 5',
  volume: 'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q5 6 0 12',
  wind: 'M2 8h9a3 3 0 1 0-3-3 M4 12h15a2.5 2.5 0 1 0-2.5-2.5 M2 16h11a2.5 2.5 0 1 1-2.5 2.5',
  check: 'M21 11a9 9 0 1 1-6-7.45 M8 11l4 4L21 5',
  flame: 'M12 2q1 5-3 8L7 8q-8 10 5 14 12-3 6-15l-1 4Q16 5 12 2Z',
  clock: 'M12 3a9 9 0 1 0 9 9A9 9 0 0 0 12 3 M12 7v6l4 2',
}
export const icon = (x) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="' +
  (['play', 'pause'].includes(x) ? 'currentColor' : 'none') +
  '"><path d="' +
  paths[x] +
  '"/></svg>'
for (const el of document.querySelectorAll('[data-icon]'))
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
