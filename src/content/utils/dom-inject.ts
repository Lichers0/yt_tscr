const BUTTON_ID = 'yt-tscr-btn';

const SUBTITLE_SVG = `
<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
  <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H4V6h16v12zM6 10h2v2H6zm0 4h8v2H6zm10 0h2v2h-2zm-6-4h8v2h-8z"/>
</svg>`;

export function injectPlayerButton(onClick: () => void): HTMLButtonElement | null {
  if (document.getElementById(BUTTON_ID)) {
    return document.getElementById(BUTTON_ID) as HTMLButtonElement;
  }

  const controls = document.querySelector('.ytp-right-controls');
  if (!controls) return null;

  const button = document.createElement('button');
  button.id = BUTTON_ID;
  button.className = 'ytp-button';
  button.title = 'YouTube Subtitle Downloader';
  button.innerHTML = SUBTITLE_SVG;
  button.addEventListener('click', onClick);

  controls.prepend(button);
  return button;
}

export function removePlayerButton(): void {
  document.getElementById(BUTTON_ID)?.remove();
}
