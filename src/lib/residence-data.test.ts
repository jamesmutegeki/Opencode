import {
  APPROVED_MEDIA_URLS,
  AUDIO_LAYERS,
  FILM,
  PROPERTY_FACTS,
  RESIDENCE_ROOMS,
} from "./residence-data";

const APPROVED_URLS = [
  "https://cdn.21st.dev/assets/mirror/01/017004afe0dc52afeb6159a3010f446361e896494c8637257e4e0d91092914ac.mp4",
  "https://cdn.21st.dev/assets/mirror/4c/4c594a34f2035ac399de31da4c17607a0f8a8600cad555451525ded5bb3f8a5c.webm",
  "https://cdn.21st.dev/assets/mirror/95/95c4186c76ab5d51e83e0c8ba312f095ef5d0e01e452a775752bd717fe8a4108.webp",
  "https://cdn.21st.dev/assets/mirror/5e/5e3468966ae011262943ae095525fd2c599d358d364644081cba993be3f6aaf1.webp",
  "https://cdn.21st.dev/assets/mirror/d0/d05fd26427cda1b18c53104b7cc0fb7ca1ef0f5bf0cd9d72ec764935bda71ec3.webp",
  "https://cdn.21st.dev/assets/mirror/4b/4b2b5e40828b5e0ac6f0fb1a22ea64c0f6bea75842fe9e236c134cb365171df7.webp",
  "https://cdn.21st.dev/assets/mirror/71/719598a3fcf6cb3f7eebe9dfa2fdeb86536775d56411fb997e8406e2034b9734.webp",
  "https://cdn.21st.dev/assets/mirror/cf/cfd49212284fdb853f85d5fcc480b65c05a5f89b60f4632d62b4675551a74029.webp",
  "https://cdn.21st.dev/assets/mirror/7a/7af382ed61b923aa25a9e8440ebb1612f78fc381113433a1584695442f67ee93.mp3",
  "https://cdn.21st.dev/assets/mirror/90/90742736a1d3cd3ae77a81769743c5b862bad466d4ec0d5b93382c9bffbccc8c.mp3",
  "https://cdn.21st.dev/assets/mirror/66/6681e5dfb057ab1909691b2e160fdc3d23814333816ac0ace7a4b69e6c68b610.mp3",
  "https://cdn.21st.dev/assets/mirror/60/6007a02e1f8e559126c9c8f86f06f63b3a2f57cd1c6dc6ad1a52c0241468892e.mp3",
  "https://cdn.21st.dev/assets/mirror/30/309081f512bb443e92c1296013146c579b45334d30ac70ad58e323823c95898f.mp3",
  "https://cdn.21st.dev/assets/mirror/1a/1aee8e33751c07a4b1d46d08c0955d4eb7f3f40e705c5caea0e8a8e16ea62518.mp3",
  "https://cdn.21st.dev/assets/mirror/d4/d4b6bf9be056f8e8516ab1a83c6d5bc733be7a885b83968484685935c32a0f1d.mp3",
  "https://cdn.21st.dev/assets/mirror/b6/b66c7b3c317c14bf0bb09be17ee7795b27e5d8b699270422e56204dbd101ec2b.mp3",
];

describe("residence data", () => {
  it("defines the four approved rooms", () => {
    expect(RESIDENCE_ROOMS.map((room) => room.name)).toEqual([
      "Steps",
      "Main room",
      "Terrace",
      "Pool",
    ]);
    expect(Object.isFrozen(RESIDENCE_ROOMS)).toBe(true);
  });

  it("defines the four approved property facts", () => {
    expect(PROPERTY_FACTS).toEqual([
      { label: "Place", value: "A private coastal retreat" },
      { label: "Material", value: "Local stone, dark timber, glass" },
      { label: "Climate", value: "Deep shade, sea air" },
      { label: "Orientation", value: "West, toward the sunset" },
    ]);
    expect(Object.isFrozen(PROPERTY_FACTS)).toBe(true);
  });

  it("defines the approved 19.85-second film sources", () => {
    expect(FILM.duration).toBe(19.85);
    expect(FILM.mp4).toBe(APPROVED_URLS[0]);
    expect(FILM.webm).toBe(APPROVED_URLS[1]);
    expect(FILM.poster).toBe(APPROVED_URLS[2]);
    expect(FILM.reducedMotionStill).toBe(APPROVED_URLS[3]);
  });

  it("defines every approved HTTPS media URL exactly once", () => {
    expect(APPROVED_MEDIA_URLS).toEqual(APPROVED_URLS);
    expect(Object.isFrozen(APPROVED_MEDIA_URLS)).toBe(true);

    for (const url of APPROVED_MEDIA_URLS) {
      expect(url.startsWith("https://cdn.21st.dev/")).toBe(true);
    }
  });

  it("uses the approved room stills and ambient audio URLs", () => {
    expect(RESIDENCE_ROOMS.map((room) => room.image)).toEqual(APPROVED_URLS.slice(4, 8));
    expect(AUDIO_LAYERS.loops.map((layer) => layer.url)).toEqual(APPROVED_URLS.slice(8, 13));
    expect(AUDIO_LAYERS.intermittent.map((call) => call.url)).toEqual(APPROVED_URLS.slice(13, 15));
    expect(AUDIO_LAYERS.interiorCue.url).toBe(APPROVED_URLS[15]);
    expect(AUDIO_LAYERS.interiorCue.time).toBe(11.92);
  });

  it("does not expose the original property name", () => {
    const residenceText = JSON.stringify({
      rooms: RESIDENCE_ROOMS,
      facts: PROPERTY_FACTS,
      film: FILM,
      audio: AUDIO_LAYERS,
    });

    expect(residenceText).not.toContain("Morne Clair");
  });
});
