import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Uncomment the following lines to run diagnostics
// import './test-supabase-connection';
// import './test-profile-table';
// import './diagnose-auth-flow';
// import './diagnose-complete';
// import './test-env-variables';
// import './test-network';
// import './diagnose-complete-network';
// import './test-supabase-endpoint';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);