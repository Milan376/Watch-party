package com.watchparty;

import java.util.List;

public class Messages {

    public static class JoinRequest {
        public String roomId;
        public String userId;
        public String username;
    }

    public static class LeaveRequest {
        public String roomId;
        public String userId;
    }

    public static class PlaybackRequest {
        public String roomId;
        public String userId;
        public double currentTime;
    }

    public static class SeekRequest {
        public String roomId;
        public String userId;
        public double time;
    }

    public static class ChangeVideoRequest {
        public String roomId;
        public String userId;
        public String videoId;
    }

    public static class AssignRoleRequest {
        public String roomId;
        public String userId;       // the host making the request
        public String targetUserId; // whose role is changing
        public String role;         // "MODERATOR" or "PARTICIPANT"
    }

    public static class RemoveRequest {
        public String roomId;
        public String userId;       // the host making the request
        public String targetUserId; // who is being removed
    }

    public static class ChatRequest {
        public String roomId;
        public String userId;
        public String username;
        public String message;
    }

    public static class RoomEvent {
        public String type; // e.g. "user_joined", "sync_state", "role_assigned", "chat_message"
        public String videoId;
        public boolean playing;
        public double currentTime;
        public List<Participant> participants;
        public String userId;
        public String username;
        public String message;
        public String removedUserId;

        public RoomEvent(String type) {
            this.type = type;
        }
    }
}
