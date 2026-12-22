import React from 'react';
import ReactDOM from 'react-dom/client';
import VisitorApp from './components/VisitorApp';
import './index.css';

async function start() {
  const debug = new URLSearchParams(location.search).get('debug') === '1'
    ? (await import('./components/VillageInspector')).loadInspector()
    : undefined;
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <VisitorApp debug={debug} />
    </React.StrictMode>,
  );
}

void start();
