import { createRoot } from 'react-dom/client';
import { AppRouter } from './client/AppRouter';
import './index.css';

// Recover once from stale/missing Vite chunks after a deployment.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  const recoveryKey = 'lismun_chunk_recovery_attempted';
  if (sessionStorage.getItem(recoveryKey) === '1') return;
  sessionStorage.setItem(recoveryKey, '1');
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(<AppRouter />);
