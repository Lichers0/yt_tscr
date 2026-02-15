// Wrapper for Chrome Native Messaging communication with AI host

const HOST_NAME = 'com.yt_tscr.ai_host';

export interface NativeStreamCallbacks {
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

let port: chrome.runtime.Port | null = null;

function getPort(): chrome.runtime.Port {
  if (!port) {
    port = chrome.runtime.connectNative(HOST_NAME);
    port.onDisconnect.addListener(() => {
      port = null;
    });
  }
  return port;
}

export function sendPrompt(text: string, callbacks: NativeStreamCallbacks): () => void {
  let cancelled = false;

  try {
    const p = getPort();

    const listener = (msg: any) => {
      if (cancelled) return;
      if (msg.type === 'chunk') {
        callbacks.onChunk(msg.data);
      } else if (msg.type === 'done') {
        callbacks.onDone();
        cleanup();
      } else if (msg.type === 'error') {
        callbacks.onError(msg.message);
        cleanup();
      }
    };

    const disconnectListener = () => {
      if (!cancelled) {
        const lastError = chrome.runtime.lastError?.message || 'Native host disconnected';
        callbacks.onError(lastError);
      }
      cleanup();
    };

    function cleanup() {
      p.onMessage.removeListener(listener);
      p.onDisconnect.removeListener(disconnectListener);
    }

    p.onMessage.addListener(listener);
    p.onDisconnect.addListener(disconnectListener);

    p.postMessage({ action: 'prompt', text });
  } catch (err: any) {
    callbacks.onError(err.message || 'Failed to connect to native host');
  }

  // Return cancel function
  return () => {
    cancelled = true;
    try {
      if (port) {
        port.postMessage({ action: 'cancel' });
      }
    } catch {}
  };
}

export function disconnectHost() {
  if (port) {
    port.disconnect();
    port = null;
  }
}
