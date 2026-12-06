import { describe, expect, it } from "vitest";

import { formatCoordinates, isApplePlatform, locationProblemAlert, mapsUrl, messageLocation } from "./location";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

const message = { serverId: 1, chatId: 7, senderId: 2, createdAt: new Date(), content: "📍 Location: 47.376900, 8.541700", imageUrl: null };

describe("location messages", () => {
  it("has a position only with both coordinates, also for the messages stored before locations", () => {
    expect(messageLocation({ ...message, latitude: 47.3769, longitude: 8.5417 })).toEqual({ latitude: 47.3769, longitude: 8.5417 });
    expect(messageLocation({ ...message, latitude: 0, longitude: 0 })).toEqual({ latitude: 0, longitude: 0 });
    expect(messageLocation({ ...message, latitude: null, longitude: null })).toBeNull();
    expect(messageLocation(message)).toBeNull();
  });

  it("formats the coordinates like the server's fallback text", () => {
    expect(formatCoordinates({ latitude: 47.3769, longitude: 8.5417 })).toBe("47.376900, 8.541700");
    expect(formatCoordinates({ latitude: -33.8688197, longitude: -151.2092934 })).toBe("-33.868820, -151.209293");
  });
});

describe("maps links", () => {
  it("opens Apple Maps on Apple devices and Google Maps everywhere else", () => {
    const location = { latitude: 47.3769, longitude: 8.5417 };
    expect(isApplePlatform(IPHONE)).toBe(true);
    expect(isApplePlatform(MAC)).toBe(true);
    expect(mapsUrl(location, IPHONE)).toBe("https://maps.apple.com/?ll=47.3769,8.5417&q=Location");
    expect(mapsUrl(location, ANDROID)).toBe("https://www.google.com/maps/search/?api=1&query=47.3769,8.5417");
    expect(mapsUrl(location, WINDOWS)).toBe("https://www.google.com/maps/search/?api=1&query=47.3769,8.5417");
  });
});

describe("location problems", () => {
  it("explains a missing access and a missing position", () => {
    expect(locationProblemAlert("noAccess").title).toBe("No access to your location");
    expect(locationProblemAlert("unavailable").title).toBe("Location unavailable");
  });
});
