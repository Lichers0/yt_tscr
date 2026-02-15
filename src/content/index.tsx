import { createRoot } from 'react-dom/client';
import App from './App';
import { injectPlayerButton, removePlayerButton } from './utils/dom-inject';
import panelCss from './styles/panel.css?inline';

const CONTAINER_ID = 'yt-tscr-root';

let root: ReturnType<typeof createRoot> | null = null;
let isVisible = false;

function getOrCreateContainer(): HTMLElement {
  let container = document.getElementById(CONTAINER_ID);
  if (container) return container;

  container = document.createElement('div');
  container.id = CONTAINER_ID;

  const shadow = container.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = panelCss;
  shadow.appendChild(style);

  const mountPoint = document.createElement('div');
  shadow.appendChild(mountPoint);

  document.body.appendChild(container);

  root = createRoot(mountPoint);
  return container;
}

function togglePanel() {
  const container = getOrCreateContainer();
  isVisible = !isVisible;

  if (isVisible) {
    container.style.display = 'block';
    root?.render(<App onClose={() => togglePanel()} />);
  } else {
    container.style.display = 'none';
  }
}

function init() {
  const tryInject = () => {
    const button = injectPlayerButton(togglePanel);
    if (!button) {
      setTimeout(tryInject, 1000);
    }
  };
  tryInject();
}

// Handle SPA navigation
document.addEventListener('yt-navigate-finish', () => {
  if (window.location.pathname === '/watch') {
    removePlayerButton();
    // Unmount React to force fresh state on next open
    if (root) {
      root.unmount();
      root = null;
    }
    const container = document.getElementById(CONTAINER_ID);
    if (container) {
      container.remove();
    }
    isVisible = false;
    init();
  }
});

init();
