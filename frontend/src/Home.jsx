import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createRoom, checkRoomExists } from './api.js'

export default function Home() {
  const [username, setUsername] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  // Every browser tab gets its own random id, this is how we tell
  // participants apart on the backend.
  function getOrCreateUserId() {
    let userId = sessionStorage.getItem('userId')
    if (!userId) {
      userId = crypto.randomUUID()
      sessionStorage.setItem('userId', userId)
    }
    return userId
  }

  function saveIdentityAndGo(roomId) {
    sessionStorage.setItem('username', username.trim())
    getOrCreateUserId()
    navigate(`/room/${roomId}`)
  }

  async function handleCreate() {
    if (!username.trim()) {
      setError('Enter your name first')
      return
    }
    setError('')
    setLoading(true)
    try {
      const roomId = await createRoom()
      saveIdentityAndGo(roomId)
    } catch (e) {
      setError('Something went wrong creating the room. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  async function handleJoin() {
    if (!username.trim()) {
      setError('Enter your name first')
      return
    }
    if (!joinCode.trim()) {
      setError('Enter a room code')
      return
    }
    setError('')
    setLoading(true)
    try {
      const exists = await checkRoomExists(joinCode.trim().toUpperCase())
      if (!exists) {
        setError('No room found with that code')
        return
      }
      saveIdentityAndGo(joinCode.trim().toUpperCase())
    } catch (e) {
      setError('Something went wrong joining the room. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page center">
      <div className="card">
        <h1>🎬 Watch Party</h1>
        <p className="subtitle">Watch YouTube videos together, in sync, with friends.</p>

        <label className="field">
          <span>Your name</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. XYZ Name"
            maxLength={20}
          />
        </label>

        <button className="btn primary" disabled={loading} onClick={handleCreate}>
          Create a new room
        </button>

        <div className="divider">or</div>

        <label className="field">
          <span>Room code</span>
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="e.g. AB12CD"
            maxLength={6}
          />
        </label>
        <button className="btn secondary" disabled={loading} onClick={handleJoin}>
          Join room
        </button>

        {error && <p className="error">{error}</p>}
      </div>
    </div>
  )
}
