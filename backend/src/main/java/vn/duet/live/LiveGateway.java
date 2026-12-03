package vn.duet.live;

import java.util.UUID;

interface LiveGateway {
    record Negotiated(String sdp, String location) {}
    Negotiated publish(UUID sessionId, String mediaPath, String credential, String offer);
    boolean delete(UUID sessionId, String mediaPath, String location);
    boolean patch(UUID sessionId, String mediaPath, String location, String fragment);
}
