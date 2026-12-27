import { createHash } from "node:crypto";
import { createRandom } from "./random.mjs";
import { renderScene } from "./scenes.mjs";

const PALETTES = {
  ember: ["#2b1b4d", "#c2476b", "#ffc987", "#8a3b63", "#1c1230"],
  glacier: ["#0f3057", "#5fa8d3", "#e8f4fa", "#4a7fa5", "#0b1f33"],
  meadow: ["#24505a", "#7fb69b", "#f6e8b1", "#4c8a76", "#12302f"],
  violet: ["#120b2e", "#6a3fa0", "#f3a6d8", "#4b2c82", "#0c0720"],
  citrus: ["#f0b07a", "#f8dcb0", "#e8653a", "#2f7f86", "#5b2f2a"],
  lagoon: ["#06182b", "#127a8a", "#7ff0cf", "#0e4a5c", "#030d18"]
};

const PALETTE_NAMES = Object.keys(PALETTES);

const SIZES = [
  { width: 832, height: 1216 },
  { width: 1024, height: 1024 },
  { width: 1216, height: 832 }
];

const SERIES = [
  {
    scene: "mountains",
    folder: "landscapes",
    prompt: "layered mountain ridges fading into morning mist, low sun, matte painting",
    tags: ["landscape", "mountains", "mist", "matte-painting"],
    checkpoint: "northlight-xl-v2.safetensors",
    lora: "atmospheric-depth"
  },
  {
    scene: "nebula",
    folder: "space",
    prompt: "ringed planet in front of a glowing nebula, deep space, scattered stars",
    tags: ["space", "planet", "nebula", "night-sky"],
    checkpoint: "orbital-dream-xl.safetensors",
    lora: "star-dust"
  },
  {
    scene: "stillLife",
    folder: "still-life",
    prompt: "ceramic vase with round blossoms beside fruit on a table, gouache, soft shadow",
    tags: ["still-life", "vase", "fruit", "gouache"],
    checkpoint: "studio-gouache-v3.safetensors",
    lora: "paper-texture"
  },
  {
    scene: "seascape",
    folder: "landscapes",
    prompt: "calm sea at golden hour, sun touching the horizon, long reflections on water",
    tags: ["landscape", "sea", "sunset", "reflection"],
    checkpoint: "northlight-xl-v2.safetensors",
    lora: "atmospheric-depth"
  },
  {
    scene: "geometric",
    folder: "abstract",
    prompt: "modernist tile pattern, quarter circles and triangles, screen print, flat colour",
    tags: ["abstract", "geometric", "pattern", "screen-print"],
    checkpoint: "flatform-print-v1.safetensors",
    lora: "riso-grain"
  },
  {
    scene: "aurora",
    folder: "landscapes",
    prompt: "aurora over a pine forest and dark hills, long exposure, clear winter night",
    tags: ["landscape", "aurora", "forest", "night-sky"],
    checkpoint: "northlight-xl-v2.safetensors",
    lora: "star-dust"
  },
  {
    scene: "city",
    folder: "cities",
    prompt: "city skyline at dusk, lit windows, stacked silhouettes, large moon",
    tags: ["city", "skyline", "sunset", "silhouette"],
    checkpoint: "flatform-print-v1.safetensors",
    lora: "neon-dusk"
  },
  {
    scene: "contours",
    folder: "abstract",
    prompt: "topographic paper-cut layers, flowing contour lines, soft gradient",
    tags: ["abstract", "paper-cut", "contour", "gradient"],
    checkpoint: "flatform-print-v1.safetensors",
    lora: "paper-texture"
  },
  {
    scene: "forest",
    folder: "landscapes",
    prompt: "pine forest in fog, layered silhouettes, pale sun behind the trees",
    tags: ["landscape", "forest", "mist", "silhouette"],
    checkpoint: "northlight-xl-v2.safetensors",
    lora: "atmospheric-depth"
  },
  {
    scene: "dunes",
    folder: "landscapes",
    prompt: "desert dunes with sharp crests, long shadows, warm haze, minimal composition",
    tags: ["landscape", "desert", "minimal", "sunset"],
    checkpoint: "studio-gouache-v3.safetensors",
    lora: "atmospheric-depth"
  }
];

const LIBRARY_ROOT = "/data/library";
const NEGATIVE_PROMPT = "text, watermark, frame, blurry, low contrast, jpeg artifacts";
const SAMPLERS = ["dpmpp_2m", "euler_ancestral", "dpmpp_sde", "uni_pc"];
const FIRST_CREATED = Date.UTC(2026, 2, 2, 9, 0);

async function createImage(position) {
  const seriesIndex = position % SERIES.length;
  const batch = Math.floor(position / SERIES.length);
  const series = SERIES[seriesIndex];
  const paletteName = PALETTE_NAMES[(batch + seriesIndex) % PALETTE_NAMES.length];
  const random = createRandom(7919 * (position + 1));
  const size = SIZES[(batch + seriesIndex) % SIZES.length];
  const bytes = await renderScene({
    scene: series.scene,
    seed: position + 11,
    palette: PALETTES[paletteName],
    ...size
  });
  const filename = `${series.scene === "stillLife" ? "still-life" : series.scene}-${paletteName}_${String(position + 1).padStart(5, "0")}.png`;
  const directory = `${LIBRARY_ROOT}/${series.folder}`;
  const record = {
    ...size,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    sourceTool: position % 4 === 3 ? "automatic1111" : "comfyui",
    prompt: `${series.prompt}, ${paletteName} palette`,
    negative: NEGATIVE_PROMPT,
    tags: [...series.tags, paletteName],
    params: {
      ...size,
      seed: random.integer(100_000_000, 4_000_000_000),
      steps: random.pick([24, 28, 32, 40]),
      cfg: random.pick([4.5, 5.5, 6, 7]),
      sampler: random.pick(SAMPLERS),
      scheduler: "karras",
      denoise: 1,
      clipskip: 2
    },
    references: [
      { kind: "checkpoint", name: series.checkpoint },
      { kind: "lora", name: series.lora }
    ],
    model_family: "sdxl",
    rating: random.integer(3, 5),
    favorite: random.integer(0, 2) === 0,
    safety: "sfw",
    directory,
    filename,
    filepath: `${directory}/${filename}`,
    description: `A ${paletteName}-toned picture: ${series.prompt}.`,
    created_at: new Date(FIRST_CREATED + position * 5_400_000).toISOString()
  };
  return { record, bytes };
}

export async function createLibrary() {
  const images = [];
  for (let position = 0; position < PALETTE_NAMES.length * SERIES.length; position += 1) {
    images.push(await createImage(position));
  }
  return images;
}
