import { useEffect, useState } from 'react'

function App() {
  const [status, setStatus] = useState('checking...')

  useEffect(() => {
    fetch('http://localhost:8080/api/health')
        .then((response) => response.json())
        .then((data) => setStatus(data.status))
        .catch(() => setStatus('not reachable'))
  }, [])

  return (
      <div>
        <h1>DevPilot</h1>
        <p>Backend status: {status}</p>
      </div>
  )
}

export default App