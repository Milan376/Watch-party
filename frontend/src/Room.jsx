import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Client } from '@stomp/stompjs'
import SockJS from 'sockjs-client'
import YouTube from 'react-youtube'
import { API_BASE } from './api.js'

function extractVideoId(input) {
  const trimmed = input.trim()
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed
  try {
    const url = new URL(trimmed)
    if (url.hostname.includes('youtu.be')) return url.pathname.slice(1)
    if (url.searchParams.get('v')) return url.searchParams.get('v')
    const shortsMatch = url.pathname.match(/\/shorts\/([a-zA-Z0-9_-]{11})/)
    if (shortsMatch) return shortsMatch[1]
  } catch (e) {
    
  }
  return null
}

export default function Room() {
  const { roomId } = useParams()
  const navigate = useNavigate()

  const username = sessionStorage.getItem('username')
  const userId = sessionStorage.getItem('userId')

  const [participants, setParticipants] = useState([])
  const [videoState, setVideoState] = useState({ videoId: '', playing: false, currentTime: 0 })
  const [chatMessages, setChatMessages] = useState([])
  const [chatInput, setChatInput] = useState('')
  const [videoInput, setVideoInput] = useState('')
  const [seekInput, setSeekInput] = useState('')
  const [removed, setRemoved] = useState(false)
  const [connected, setConnected] = useState(false)

  const clientRef = useRef(null)
  const playerRef = useRef(null)
  const lastVideoIdRef = useRef('')
  const pendingSyncRef = useRef(null)

  useEffect(() => {
    if (!username || !userId) {
      navigate('/')
    }

  }, [])

  const myRole = useMemo(() => {
    const me = participants.find((p) => p.userId === userId)
    return me ? me.role : 'PARTICIPANT'
  }, [participants, userId])

  const canControl = myRole === 'HOST' || myRole === 'MODERATOR'
  const isHost = myRole === 'HOST'

  function syncPlayer(videoId, playing, currentTime) {
    const player = playerRef.current
    if (!player) {
      pendingSyncRef.current = { videoId, playing, currentTime }
      return
    }
    if (videoId && videoId !== lastVideoIdRef.current) {
      lastVideoIdRef.current = videoId
      player.loadVideoById({ videoId, startSeconds: currentTime || 0 })
    } else if (typeof currentTime === 'number') {
      const drift = Math.abs((player.getCurrentTime?.() || 0) - currentTime)
      if (drift > 1.5) {
        player.seekTo(currentTime, true)
      }
    }
    if (playing) {
      player.playVideo?.()
    } else {
      player.pauseVideo?.()
    }
  }

  function addSystemMessage(text) {
    setChatMessages((prev) => [...prev, { system: true, message: text, id: crypto.randomUUID() }])
  }

  function handleServerEvent(event) {
    switch (event.type) {
      case 'user_joined':
        setParticipants(event.participants || [])
        setVideoState({ videoId: event.videoId, playing: event.playing, currentTime: event.currentTime })
        syncPlayer(event.videoId, event.playing, event.currentTime)
        addSystemMessage(`${event.username} joined the room`)
        break
      case 'user_left':
        setParticipants(event.participants || [])
        addSystemMessage(`${event.username} left the room`)
        break
      case 'sync_state':
        setVideoState({ videoId: event.videoId, playing: event.playing, currentTime: event.currentTime })
        syncPlayer(event.videoId, event.playing, event.currentTime)
        break
      case 'role_assigned':
        setParticipants(event.participants || [])
        if (event.userId === userId) {
          addSystemMessage(`You are now a ${event.participants.find((p) => p.userId === userId)?.role}`)
        }
        break
      case 'participant_removed':
        setParticipants(event.participants || [])
        if (event.removedUserId === userId) {
          setRemoved(true)
          clientRef.current?.deactivate()
        }
        break
      case 'chat_message':
        setChatMessages((prev) => [...prev, { system: false, username: event.username, message: event.message, id: crypto.randomUUID() }])
        break
      default:
        break
    }
  }


  useEffect(() => {
    if (!username || !userId) return

    const client = new Client({
      webSocketFactory: () => new SockJS(`${API_BASE}/ws`),
      reconnectDelay: 4000,
      onConnect: () => {
        setConnected(true)
        client.subscribe(`/topic/room/${roomId}`, (message) => {
          handleServerEvent(JSON.parse(message.body))
        })
        client.publish({
          destination: '/app/join',
          body: JSON.stringify({ roomId, userId, username }),
        })
      },
      onDisconnect: () => setConnected(false),
    })

    client.activate()
    clientRef.current = client

    return () => {
      if (client.connected) {
        client.publish({ destination: '/app/leave', body: JSON.stringify({ roomId, userId }) })
      }
      client.deactivate()
    }

  }, [roomId])

  
  useEffect(() => {
    if (!isHost || !videoState.playing) return
    const interval = setInterval(() => {
      const player = playerRef.current
      if (player && clientRef.current?.connected) {
        clientRef.current.publish({
          destination: '/app/seek',
          body: JSON.stringify({ roomId, userId, time: player.getCurrentTime() }),
        })
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [isHost, videoState.playing, roomId, userId])

  function publish(destination, payload) {
    clientRef.current?.publish({ destination, body: JSON.stringify(payload) })
  }

  function handlePlayerReady(e) {
    playerRef.current = e.target
    if (pendingSyncRef.current) {
      const { videoId, playing, currentTime } = pendingSyncRef.current
      syncPlayer(videoId, playing, currentTime)
      pendingSyncRef.current = null
    }
  }

  function handlePlayClick() {
    publish('/app/play', { roomId, userId, currentTime: playerRef.current?.getCurrentTime?.() || 0 })
  }

  function handlePauseClick() {
    publish('/app/pause', { roomId, userId, currentTime: playerRef.current?.getCurrentTime?.() || 0 })
  }

  function handleSeekSubmit(e) {
    e.preventDefault()
    const seconds = parseFloat(seekInput)
    if (!Number.isNaN(seconds)) {
      publish('/app/seek', { roomId, userId, time: seconds })
    }
    setSeekInput('')
  }

  function handleChangeVideoSubmit(e) {
    e.preventDefault()
    const videoId = extractVideoId(videoInput)
    if (!videoId) {
      alert('Could not read a video id from that link')
      return
    }
    publish('/app/changeVideo', { roomId, userId, videoId })
    setVideoInput('')
  }

  function handleChatSubmit(e) {
    e.preventDefault()
    if (!chatInput.trim()) return
    publish('/app/chat', { roomId, userId, username, message: chatInput.trim() })
    setChatInput('')
  }

  function handleAssignRole(targetUserId, role) {
    publish('/app/assignRole', { roomId, userId, targetUserId, role })
  }

  function handleRemove(targetUserId) {
    if (confirm('Remove this participant from the room?')) {
      publish('/app/removeParticipant', { roomId, userId, targetUserId })
    }
  }

  function copyInviteLink() {
    navigator.clipboard.writeText(window.location.href)
    alert('Room link copied!')
  }

  if (removed) {
    return (
      <div className="page center">
        <div className="card">
          <h2>You were removed from this room</h2>
          <button className="btn primary" onClick={() => navigate('/')}>Back to home</button>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <header className="room-header">
        <div>
          <h2>Room {roomId}</h2>
          <span className={`status ${connected ? 'online' : 'offline'}`}>
            {connected ? 'Connected' : 'Connecting…'}
          </span>
        </div>
        <button className="btn small" onClick={copyInviteLink}>Copy invite link</button>
      </header>

      <div className="room-layout">
        <div className="video-column">
          <div className="player-wrapper">
            {videoState.videoId ? (
              <YouTube
                videoId={videoState.videoId}
                opts={{
                  width: '100%',
                  height: '100%',
                  playerVars: { controls: 0, disablekb: 1, modestbranding: 1, rel: 0, autoplay: 1 },
                }}
                onReady={handlePlayerReady}
                className="player"
              />
            ) : (
              <div className="player-placeholder">
                {canControl ? 'Paste a YouTube link below to get started' : 'Waiting for the host to start a video…'}
              </div>
            )}
          </div>

          {canControl && (
            <div className="controls">
              <button className="btn small" onClick={handlePlayClick}>▶ Play</button>
              <button className="btn small" onClick={handlePauseClick}>⏸ Pause</button>
              <form className="inline-form" onSubmit={handleSeekSubmit}>
                <input
                  type="number"
                  placeholder="Seek to (seconds)"
                  value={seekInput}
                  onChange={(e) => setSeekInput(e.target.value)}
                />
                <button className="btn small" type="submit">Seek</button>
              </form>
              <form className="inline-form" onSubmit={handleChangeVideoSubmit}>
                <input
                  type="text"
                  placeholder="Paste a YouTube link"
                  value={videoInput}
                  onChange={(e) => setVideoInput(e.target.value)}
                />
                <button className="btn small" type="submit">Change video</button>
              </form>
            </div>
          )}
        </div>

        <div className="side-column">
          <div className="panel">
            <h3>Participants ({participants.length})</h3>
            <ul className="participant-list">
              {participants.map((p) => (
                <li key={p.userId} className="participant">
                  <span className="participant-name">
                    {p.username} {p.userId === userId && <em>(you)</em>}
                  </span>
                  <span className={`role-badge role-${p.role.toLowerCase()}`}>{p.role}</span>
                  {isHost && p.userId !== userId && (
                    <div className="participant-actions">
                      {p.role !== 'MODERATOR' && (
                        <button className="link-btn" onClick={() => handleAssignRole(p.userId, 'MODERATOR')}>
                          Make moderator
                        </button>
                      )}
                      {p.role !== 'PARTICIPANT' && (
                        <button className="link-btn" onClick={() => handleAssignRole(p.userId, 'PARTICIPANT')}>
                          Make participant
                        </button>
                      )}
                      <button className="link-btn danger" onClick={() => handleRemove(p.userId)}>
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="panel chat-panel">
            <h3>Chat</h3>
            <div className="chat-messages">
              {chatMessages.map((m) => (
                <div key={m.id} className={m.system ? 'chat-system' : 'chat-line'}>
                  {m.system ? m.message : (
                    <>
                      <strong>{m.username}: </strong>
                      {m.message}
                    </>
                  )}
                </div>
              ))}
            </div>
            <form className="inline-form" onSubmit={handleChatSubmit}>
              <input
                type="text"
                placeholder="Say something…"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button className="btn small" type="submit">Send</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
