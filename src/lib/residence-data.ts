import { FILM_DURATION_SECONDS, INTERIOR_CUE_TIME } from "./scroll-timeline";

export const BRAND = "James Stone Residence";
export const RESIDENCE_LABEL = "Private residence";
export const LOCATION_LABEL = "Leeward Coast";
export const OPENING_LINE = "Built from the ground itself.";
export const CLOSING_LINE = "Made for the heat.";
export const CLOSING_STATEMENT = "A house shaped by stone, shade and air.";

export const CHAPTERS = Object.freeze([
  Object.freeze({
    number: "01 / Material",
    headline: "One material. A hundred ways to hold light.",
    subline: "Local stone",
    subline2: "",
    progressStart: 0,
    progressEnd: 0.25,
  }),
  Object.freeze({
    number: "02 / Shade",
    headline: "",
    subline: "",
    subline2: "",
    progressStart: 0.25,
    progressEnd: 0.5,
  }),
  Object.freeze({
    number: "03 / Elements",
    headline: "Stone / Mass",
    subline: "Shadow / Filter",
    subline2: "Air / Void",
    progressStart: 0.5,
    progressEnd: 0.75,
  }),
  Object.freeze({
    number: "04 / Light",
    headline: "Between stone and light.",
    subline: "",
    subline2: "",
    progressStart: 0.75,
    progressEnd: 1,
  }),
]);

export const PROPERTY_INTRO = Object.freeze({
  title: "The house was shaped by the site.",
  description:
    "A ridge anchors the plan. Deep roof shade tempers the sun. Sliding glass opens the interior to sea air without naming a place.",
});

export const PROPERTY_FACTS = Object.freeze([
  Object.freeze({ label: "Place", value: "A private coastal retreat" }),
  Object.freeze({
    label: "Material",
    value: "Local stone, dark timber, glass",
  }),
  Object.freeze({ label: "Climate", value: "Deep shade, sea air" }),
  Object.freeze({ label: "Orientation", value: "West, toward the sunset" }),
]);

export const RESIDENCE_ROOMS = Object.freeze([
  Object.freeze({
    name: "Steps",
    description: "Cut stone steps descend from the ridge to the entry.",
    image:
      "https://cdn.21st.dev/assets/mirror/d0/d05fd26427cda1b18c53104b7cc0fb7ca1ef0f5bf0cd9d72ec764935bda71ec3.webp",
    alt: "Stone steps descending from the ridge",
  }),
  Object.freeze({
    name: "Main room",
    description: "A timber roof frames the living space. Sliding glass opens to the terrace.",
    image:
      "https://cdn.21st.dev/assets/mirror/4b/4b2b5e40828b5e0ac6f0fb1a22ea64c0f6bea75842fe9e236c134cb365171df7.webp",
    alt: "Main living room with timber roof and sliding glass",
  }),
  Object.freeze({
    name: "Terrace",
    description: "A stone terrace extends the interior toward the horizon.",
    image:
      "https://cdn.21st.dev/assets/mirror/71/719598a3fcf6cb3f7eebe9dfa2fdeb86536775d56411fb997e8406e2034b9734.webp",
    alt: "Stone terrace overlooking the coast",
  }),
  Object.freeze({
    name: "Pool",
    description: "An infinity pool merges with the sea line at sunset.",
    image:
      "https://cdn.21st.dev/assets/mirror/cf/cfd49212284fdb853f85d5fcc480b65c05a5f89b60f4632d62b4675551a74029.webp",
    alt: "Infinity pool at sunset",
  }),
]);

export const FILM = Object.freeze({
  duration: FILM_DURATION_SECONDS,
  mp4: "https://cdn.21st.dev/assets/mirror/01/017004afe0dc52afeb6159a3010f446361e896494c8637257e4e0d91092914ac.mp4",
  webm: "https://cdn.21st.dev/assets/mirror/4c/4c594a34f2035ac399de31da4c17607a0f8a8600cad555451525ded5bb3f8a5c.webm",
  poster:
    "https://cdn.21st.dev/assets/mirror/95/95c4186c76ab5d51e83e0c8ba312f095ef5d0e01e452a775752bd717fe8a4108.webp",
  reducedMotionStill:
    "https://cdn.21st.dev/assets/mirror/5e/5e3468966ae011262943ae095525fd2c599d358d364644081cba993be3f6aaf1.webp",
});

export const AUDIO_ASSETS = Object.freeze({
  loops: Object.freeze({
    birds:
      "https://cdn.21st.dev/assets/mirror/7a/7af382ed61b923aa25a9e8440ebb1612f78fc381113433a1584695442f67ee93.mp3",
    forest:
      "https://cdn.21st.dev/assets/mirror/90/90742736a1d3cd3ae77a81769743c5b862bad466d4ec0d5b93382c9bffbccc8c.mp3",
    surf: "https://cdn.21st.dev/assets/mirror/66/6681e5dfb057ab1909691b2e160fdc3d23814333816ac0ace7a4b69e6c68b610.mp3",
    water:
      "https://cdn.21st.dev/assets/mirror/60/6007a02e1f8e559126c9c8f86f06f63b3a2f57cd1c6dc6ad1a52c0241468892e.mp3",
    room: "https://cdn.21st.dev/assets/mirror/30/309081f512bb443e92c1296013146c579b45334d30ac70ad58e323823c95898f.mp3",
  }),
  intermittent: Object.freeze([
    Object.freeze({
      name: "callA",
      time: 0.15,
      url: "https://cdn.21st.dev/assets/mirror/1a/1aee8e33751c07a4b1d46d08c0955d4eb7f3f40e705c5caea0e8a8e16ea62518.mp3",
    }),
    Object.freeze({
      name: "callB",
      time: 0.55,
      url: "https://cdn.21st.dev/assets/mirror/d4/d4b6bf9be056f8e8516ab1a83c6d5bc733be7a885b83968484685935c32a0f1d.mp3",
    }),
  ]),
  interiorCue:
    "https://cdn.21st.dev/assets/mirror/b6/b66c7b3c317c14bf0bb09be17ee7795b27e5d8b699270422e56204dbd101ec2b.mp3",
});

export const AUDIO_LAYERS = Object.freeze({
  loops: Object.freeze([
    Object.freeze({
      name: "birds",
      url: AUDIO_ASSETS.loops.birds,
      start: 0,
      end: 1,
    }),
    Object.freeze({
      name: "forest",
      url: AUDIO_ASSETS.loops.forest,
      start: 0,
      end: 0.6,
    }),
    Object.freeze({
      name: "surf",
      url: AUDIO_ASSETS.loops.surf,
      start: 0,
      end: 0.4,
    }),
    Object.freeze({
      name: "water",
      url: AUDIO_ASSETS.loops.water,
      start: 0.4,
      end: 1,
    }),
    Object.freeze({
      name: "room",
      url: AUDIO_ASSETS.loops.room,
      start: 0.6,
      end: 1,
    }),
  ]),
  intermittent: AUDIO_ASSETS.intermittent,
  interiorCue: Object.freeze({
    name: "interior",
    url: AUDIO_ASSETS.interiorCue,
    time: INTERIOR_CUE_TIME,
  }),
});

export const APPROVED_MEDIA_URLS = Object.freeze([
  FILM.mp4,
  FILM.webm,
  FILM.poster,
  FILM.reducedMotionStill,
  ...RESIDENCE_ROOMS.map((room) => room.image),
  ...AUDIO_LAYERS.loops.map((layer) => layer.url),
  ...AUDIO_LAYERS.intermittent.map((call) => call.url),
  AUDIO_LAYERS.interiorCue.url,
]);

export const INQUIRY_FIELDS = Object.freeze([
  Object.freeze({
    name: "name",
    label: "Name",
    type: "text",
    required: true,
  }),
  Object.freeze({
    name: "email",
    label: "Email address",
    type: "email",
    required: true,
  }),
  Object.freeze({
    name: "arrival",
    label: "Arrival date",
    type: "date",
    required: true,
  }),
  Object.freeze({
    name: "departure",
    label: "Departure date",
    type: "date",
    required: true,
  }),
  Object.freeze({
    name: "guests",
    label: "Number of guests",
    type: "number",
    required: true,
    min: 1,
    max: 20,
  }),
  Object.freeze({
    name: "notes",
    label: "Notes",
    type: "textarea",
    required: false,
  }),
]);
