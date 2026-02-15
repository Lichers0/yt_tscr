import { useState, useCallback } from 'react';
import { checkConnection } from '../utils/native-messaging';
import { downloadInstallScript } from '../utils/installer-generator';
import { DownloadIcon } from './icons';

interface NativeHostSetupProps {
  onConnected: () => void;
}

type Status = 'idle' | 'checking' | 'success' | 'failed';

export default function NativeHostSetup({ onConnected }: NativeHostSetupProps) {
  const [status, setStatus] = useState<Status>('idle');
  const [downloaded, setDownloaded] = useState(false);

  const handleDownload = useCallback(() => {
    downloadInstallScript();
    setDownloaded(true);
  }, []);

  const handleCheck = useCallback(async () => {
    setStatus('checking');
    const connected = await checkConnection();
    if (connected) {
      setStatus('success');
      setTimeout(onConnected, 800);
    } else {
      setStatus('failed');
    }
  }, [onConnected]);

  return (
    <div className="yt-tscr-setup">
      <div className="yt-tscr-setup-title">AI Chat Setup</div>
      <div className="yt-tscr-setup-desc">
        AI Chat requires a local helper to communicate with Claude CLI.
        This is a one-time setup.
      </div>

      <div className="yt-tscr-setup-steps">
        <div className="yt-tscr-setup-step">
          <span className="yt-tscr-setup-num">1</span>
          <div className="yt-tscr-setup-step-content">
            <div>Download the setup script</div>
            <button className="yt-tscr-setup-btn" onClick={handleDownload}>
              <DownloadIcon /> Download Setup Script
            </button>
          </div>
        </div>

        <div className={`yt-tscr-setup-step ${!downloaded ? 'dimmed' : ''}`}>
          <span className="yt-tscr-setup-num">2</span>
          <div className="yt-tscr-setup-step-content">
            <div>Run it in Terminal:</div>
            <code className="yt-tscr-setup-code">bash ~/Downloads/setup-yt-ai-host.sh</code>
          </div>
        </div>

        <div className={`yt-tscr-setup-step ${!downloaded ? 'dimmed' : ''}`}>
          <span className="yt-tscr-setup-num">3</span>
          <div className="yt-tscr-setup-step-content">
            <div>Verify the connection</div>
            <button
              className="yt-tscr-setup-btn check"
              onClick={handleCheck}
              disabled={status === 'checking'}
            >
              {status === 'checking' ? 'Checking...' :
               status === 'success' ? 'Connected!' :
               status === 'failed' ? 'Retry Check' :
               'Check Connection'}
            </button>
            {status === 'failed' && (
              <div className="yt-tscr-setup-error">
                Could not connect. Make sure you ran the script and Node.js is installed.
              </div>
            )}
            {status === 'success' && (
              <div className="yt-tscr-setup-success">
                Connected successfully!
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
