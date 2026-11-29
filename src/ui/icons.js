const ICON = {
  back:'<path d="M15 18l-6-6 6-6"/>',
  arrowR:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowL:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
  shuffle:'<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  reset:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
  send:'<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
  check:'<path d="M20 6L9 17l-5-5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  play:'<path d="M6 4l14 8-14 8z"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14zM20 17v4H6.5"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24">${ICON[n]}</svg>`;

export { ic };
