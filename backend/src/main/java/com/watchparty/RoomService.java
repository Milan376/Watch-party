package com.watchparty;

import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import com.watchparty.Messages.RoomEvent;

@Service
public class RoomService {

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; 
    private static final SecureRandom RANDOM = new SecureRandom();

    private final Map<String, RoomState> rooms = new ConcurrentHashMap<>();

    public String createRoom() {
        String roomId;
        do {
            roomId = generateCode();
        } while (rooms.containsKey(roomId));

        rooms.put(roomId, new RoomState(roomId));
        return roomId;
    }

    public boolean roomExists(String roomId) {
        return rooms.containsKey(normalize(roomId));
    }

  
    private String normalize(String roomId) {
        return roomId == null ? null : roomId.trim().toUpperCase();
    }

    private String generateCode() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 6; i++) {
            sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
        }
        return sb.toString();
    }

    private List<Participant> participantList(RoomState room) {
        return new ArrayList<>(room.getParticipants().values());
    }


    public synchronized RoomEvent join(String roomId, String userId, String username) {
        roomId = normalize(roomId);
        RoomState room = rooms.get(roomId);
        if (room == null) {
            return null; 
        }

        Role role = room.getParticipants().isEmpty() ? Role.HOST : Role.PARTICIPANT;
        room.getParticipants().put(userId, new Participant(userId, username, role));

        RoomEvent event = new RoomEvent("user_joined");
        event.userId = userId;
        event.username = username;
        event.participants = participantList(room);
        event.videoId = room.getVideoId();
        event.playing = room.isPlaying();
        event.currentTime = room.getCurrentTime();
        return event;
    }

    public synchronized RoomEvent leave(String roomId, String userId) {
        roomId = normalize(roomId);
        RoomState room = rooms.get(roomId);
        if (room == null) {
            return null;
        }

        Participant leaving = room.getParticipants().remove(userId);
        if (leaving == null) {
            return null;
        }

    
        if (leaving.getRole() == Role.HOST && !room.getParticipants().isEmpty()) {
            Participant newHost = room.getParticipants().values().iterator().next();
            newHost.setRole(Role.HOST);
        }

        RoomEvent event = new RoomEvent("user_left");
        event.userId = userId;
        event.username = leaving.getUsername();
        event.participants = participantList(room);
        return event;
    }


    private boolean canControlPlayback(RoomState room, String userId) {
        Participant p = room.getParticipants().get(userId);
        return p != null && (p.getRole() == Role.HOST || p.getRole() == Role.MODERATOR);
    }

    public synchronized RoomEvent setPlaying(String roomId, String userId, boolean playing, double currentTime) {
        roomId = normalize(roomId);
        RoomState room = rooms.get(roomId);
        if (room == null || !canControlPlayback(room, userId)) {
            return null;
        }
        room.setPlaying(playing);
        room.setCurrentTime(currentTime);

        RoomEvent event = new RoomEvent("sync_state");
        event.videoId = room.getVideoId();
        event.playing = room.isPlaying();
        event.currentTime = room.getCurrentTime();
        return event;
    }

    public synchronized RoomEvent seek(String roomId, String userId, double time) {
        roomId = normalize(roomId);
        RoomState room = rooms.get(roomId);
        if (room == null || !canControlPlayback(room, userId)) {
            return null;
        }
        room.setCurrentTime(time);

        RoomEvent event = new RoomEvent("sync_state");
        event.videoId = room.getVideoId();
        event.playing = room.isPlaying();
        event.currentTime = room.getCurrentTime();
        return event;
    }

    public synchronized RoomEvent changeVideo(String roomId, String userId, String videoId) {
        roomId = normalize(roomId);
        RoomState room = rooms.get(roomId);
        if (room == null || !canControlPlayback(room, userId)) {
            return null;
        }
        room.setVideoId(videoId);
        room.setCurrentTime(0);
        room.setPlaying(true);

        RoomEvent event = new RoomEvent("sync_state");
        event.videoId = room.getVideoId();
        event.playing = room.isPlaying();
        event.currentTime = room.getCurrentTime();
        return event;
    }

    // ----- role management (Host only) -----

    public synchronized RoomEvent assignRole(String roomId, String requesterId, String targetUserId, String roleName) {
        roomId = normalize(roomId);
        RoomState room = rooms.get(roomId);
        if (room == null) {
            return null;
        }
        Participant requester = room.getParticipants().get(requesterId);
        Participant target = room.getParticipants().get(targetUserId);
        if (requester == null || target == null || requester.getRole() != Role.HOST) {
            return null; // only the Host can assign roles
        }

        Role newRole;
        try {
            newRole = Role.valueOf(roleName);
        } catch (IllegalArgumentException e) {
            return null;
        }
        if (newRole == Role.HOST) {
            return null; // host is only assigned automatically, not via this endpoint
        }
        target.setRole(newRole);

        RoomEvent event = new RoomEvent("role_assigned");
        event.userId = target.getUserId();
        event.username = target.getUsername();
        event.participants = participantList(room);
        return event;
    }

    public synchronized RoomEvent removeParticipant(String roomId, String requesterId, String targetUserId) {
        roomId = normalize(roomId);
        RoomState room = rooms.get(roomId);
        if (room == null) {
            return null;
        }
        Participant requester = room.getParticipants().get(requesterId);
        if (requester == null || requester.getRole() != Role.HOST) {
            return null; // only the Host can remove people
        }
        Participant removed = room.getParticipants().remove(targetUserId);
        if (removed == null) {
            return null;
        }

        RoomEvent event = new RoomEvent("participant_removed");
        event.removedUserId = targetUserId;
        event.participants = participantList(room);
        return event;
    }


    public RoomEvent chat(String roomId, String userId, String username, String message) {
        roomId = normalize(roomId);
        RoomState room = rooms.get(roomId);
        if (room == null || !room.getParticipants().containsKey(userId)) {
            return null;
        }
        RoomEvent event = new RoomEvent("chat_message");
        event.userId = userId;
        event.username = username;
        event.message = message;
        return event;
    }
}
