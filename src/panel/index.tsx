import { createRoot } from 'react-dom/client';
import App from '../content/App';
import '../content/styles/panel.css';

const root = createRoot(document.getElementById('root')!);
root.render(<App onClose={() => window.close()} />);
