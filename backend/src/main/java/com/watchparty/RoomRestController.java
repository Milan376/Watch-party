package com.watchparty;

import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/rooms")
public class RoomRestController {

    private final RoomService roomService;

    public RoomRestController(RoomService roomService) {
        this.roomService = roomService;
    }

    @PostMapping
    public Map<String, String> createRoom() {
        String roomId = roomService.createRoom();
        return Map.of("roomId", roomId);
    }

    
    @GetMapping("/{roomId}/exists")
    public Map<String, Boolean> roomExists(@PathVariable String roomId) {
        return Map.of("exists", roomService.roomExists(roomId.toUpperCase()));
    }
}
