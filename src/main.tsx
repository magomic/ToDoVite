import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

document.documentElement.classList.add('dark')

// console.log('main.jsx läuft') // Debug: sollte in der Browser-Konsole erscheinen

ReactDOM.createRoot(document.getElementById('root')).render(
  // testweise ohne StrictMode, nur zum Eingrenzen
  <App />
)