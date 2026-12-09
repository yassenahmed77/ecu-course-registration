// Entry point: mounts the React app inside <div id="root"> in index.html.
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { isConfigured } from './lib/supabase.js'
import './styles.css'

// If the .env file is missing, say so plainly instead of showing a blank page.
function MissingConfig() {
  return (
    <div className="content">
      <h1>Configuration missing</h1>
      <p>
        Copy <code>.env.example</code> to <code>.env</code>, fill in <code>VITE_SUPABASE_URL</code> and{' '}
        <code>VITE_SUPABASE_ANON_KEY</code>, then restart <code>npm run dev</code>.
      </p>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isConfigured ? (
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </BrowserRouter>
    ) : (
      <MissingConfig />
    )}
  </React.StrictMode>
)
