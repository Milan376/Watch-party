package com.watchparty;

import java.util.LinkedHashMap;
import java.util.Map;

public class RoomState {

    private String roomId;
    private String videoId = "";
    private boolean playing = false;
    private double currentTime = 0;

    // userId -> Participant. LinkedHashMap so the join order stays stable in the UI.
    private final Map<String, Participant> participants = new LinkedHashMap<>();

    public RoomState(String roomId) {
        this.roomId = roomId;
    }

    public String getRoomId() {
        return roomId;
    }

    public String getVideoId() {
        return videoId;
    }

    public void setVideoId(String videoId) {
        this.videoId = videoId;
    }

    public boolean isPlaying() {
        return playing;
    }

    public void setPlaying(boolean playing) {
        this.playing = playing;
    }

    public double getCurrentTime() {
        return currentTime;
    }

    public void setCurrentTime(double currentTime) {
        this.currentTime = currentTime;
    }

    public Map<String, Participant> getParticipants() {
        return participants;
    }
}
