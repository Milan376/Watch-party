package com.watchparty;

import com.watchparty.Messages.*;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;


@Controller
public class RoomSocketController {

    private final RoomService roomService;
    private final SimpMessagingTemplate messagingTemplate;

    public RoomSocketController(RoomService roomService, SimpMessagingTemplate messagingTemplate) {
        this.roomService = roomService;
        this.messagingTemplate = messagingTemplate;
    }

    private void broadcast(String roomId, RoomEvent event) {
        if (event == null) {
            return;
        }
        messagingTemplate.convertAndSend("/topic/room/" + roomId, event);
    }

    @MessageMapping("/join")
    public void join(JoinRequest req) {
        broadcast(req.roomId, roomService.join(req.roomId, req.userId, req.username));
    }

    @MessageMapping("/leave")
    public void leave(LeaveRequest req) {
        broadcast(req.roomId, roomService.leave(req.roomId, req.userId));
    }

    @MessageMapping("/play")
    public void play(PlaybackRequest req) {
        broadcast(req.roomId, roomService.setPlaying(req.roomId, req.userId, true, req.currentTime));
    }

    @MessageMapping("/pause")
    public void pause(PlaybackRequest req) {
        broadcast(req.roomId, roomService.setPlaying(req.roomId, req.userId, false, req.currentTime));
    }

    @MessageMapping("/seek")
    public void seek(SeekRequest req) {
        broadcast(req.roomId, roomService.seek(req.roomId, req.userId, req.time));
    }

    @MessageMapping("/changeVideo")
    public void changeVideo(ChangeVideoRequest req) {
        broadcast(req.roomId, roomService.changeVideo(req.roomId, req.userId, req.videoId));
    }

    @MessageMapping("/assignRole")
    public void assignRole(AssignRoleRequest req) {
        broadcast(req.roomId, roomService.assignRole(req.roomId, req.userId, req.targetUserId, req.role));
    }

    @MessageMapping("/removeParticipant")
    public void removeParticipant(RemoveRequest req) {
        broadcast(req.roomId, roomService.removeParticipant(req.roomId, req.userId, req.targetUserId));
    }

    @MessageMapping("/chat")
    public void chat(ChatRequest req) {
        broadcast(req.roomId, roomService.chat(req.roomId, req.userId, req.username, req.message));
    }
}
