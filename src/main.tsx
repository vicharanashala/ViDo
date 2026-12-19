import ReactDOM from 'react-dom/client';
import React from 'react';
import App from './App';
import './index.css';

// Restore persisted accent theme before first paint
try {
  const saved = localStorage.getItem('vido_accent');
  const valid = saved === 'blue' || saved === 'indigo' || saved === 'green' ? saved : 'blue';
  document.documentElement.setAttribute('data-accent', valid);
} catch {
  document.documentElement.setAttribute('data-accent', 'blue');
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
