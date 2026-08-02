
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080'

export async function createRoom() {
  const res = await fetch(`${API_BASE}/api/rooms`, { method: 'POST' })
  if (!res.ok) throw new Error('Could not create room')
  const data = await res.json()
  return data.roomId
}

export async function checkRoomExists(roomId) {
  const res = await fetch(`${API_BASE}/api/rooms/${roomId}/exists`)
  if (!res.ok) throw new Error('Could not check room')
  const data = await res.json()
  return data.exists
}

export { API_BASE }
