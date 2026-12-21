import React from 'react';
import ReactDOM from 'react-dom/client';
import VisitorApp from './components/VisitorApp';
import './index.css';

const ImpasseApp = React.lazy(() => import('./components/ImpasseApp'));
const isImpasse = new URLSearchParams(window.location.search).get('story') === 'impasse';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <React.Suspense fallback={<p role="status">Opening Zmaiovo…</p>}>
      {isImpasse ? <ImpasseApp /> : <VisitorApp />}
    </React.Suspense>
  </React.StrictMode>,
);
