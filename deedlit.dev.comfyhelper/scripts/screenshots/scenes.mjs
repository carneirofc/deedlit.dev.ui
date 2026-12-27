import sharp from "sharp";
import { createRandom } from "./random.mjs";

const range = (count) => Array.from({ length: count }, (_, index) => index);

const mix = (from, to, amount) => {
  const channel = (hex, offset) => Number.parseInt(hex.slice(offset, offset + 2), 16);
  const blended = [1, 3, 5].map((offset) =>
    Math.round(channel(from, offset) * (1 - amount) + channel(to, offset) * amount)
      .toString(16)
      .padStart(2, "0")
  );
  return `#${blended.join("")}`;
};

const linear = (id, stops, vertical = true) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops
    .map((color, index) => `<stop offset="${index / (stops.length - 1)}" stop-color="${color}"/>`)
    .join("")}</linearGradient>`;

const glow = (id, color) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="0.9"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

const ray = (id, color) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="0.85" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`;

const blur = (id, amount) =>
  `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${amount}"/></filter>`;

const backdrop = ({ width, height }, colors) =>
  `<defs>${linear("sky", colors)}</defs><rect width="${width}" height="${height}" fill="url(#sky)"/>`;

const orb = (x, y, radius, color) =>
  `<defs>${glow("halo", color)}</defs><circle cx="${x}" cy="${y}" r="${radius * 4}" fill="url(#halo)" opacity="0.55"/><circle cx="${x}" cy="${y}" r="${radius}" fill="${color}"/>`;

const stars = ({ width, height }, random, count) =>
  range(count)
    .map(
      () =>
        `<circle cx="${random.between(0, width)}" cy="${random.between(0, height)}" r="${random.between(0.6, 2.4)}" fill="#ffffff" opacity="${random.between(0.3, 1)}"/>`
    )
    .join("");

const skyline = (random, width, base, roughness) => {
  const waves = range(6).map((octave) => ({
    frequency: 2 ** octave * random.between(0.8, 1.3),
    amplitude: roughness / 1.9 ** octave,
    phase: random.between(0, 6.28)
  }));
  return range(161)
    .map((step) => {
      const x = (width * step) / 160;
      const lift = waves.reduce(
        (sum, wave) =>
          sum +
          wave.amplitude *
            (1 - 2 * Math.abs(Math.sin((step / 160) * wave.frequency * 3.14 + wave.phase))),
        0
      );
      return `${x.toFixed(1)},${(base - lift).toFixed(1)}`;
    })
    .join(" ");
};

const ridgeLayers = (size, random, { count, from, to, start, roughness }) =>
  range(count)
    .map((layer) => {
      const depth = layer / (count - 1);
      const base = size.height * (start + (1 - start) * depth * 0.85);
      const line = skyline(random, size.width, base, size.height * roughness * (0.6 + depth * 0.5));
      const id = `ridge${layer}`;
      const color = mix(from, to, depth);
      return `<defs>${linear(id, [color, mix(color, from, 0.45)])}</defs><polygon points="0,${size.height} ${line} ${size.width},${size.height}" fill="url(#${id})"/>`;
    })
    .join("");

const pine = (x, base, height, color) =>
  range(5)
    .map((tier) => {
      const top = base - height + (height * tier * 0.8) / 5;
      const spread = height * (0.07 + tier * 0.045);
      return `<path d="M${x} ${top} L${x + spread} ${top + height * 0.32} Q${x} ${top + height * 0.25} ${x - spread} ${top + height * 0.32} Z" fill="${color}"/>`;
    })
    .join("");

const mountains = (size, random, [high, low, light, far, near]) =>
  backdrop(size, [high, low, light]) +
  orb(
    size.width * random.between(0.25, 0.75),
    size.height * random.between(0.2, 0.32),
    size.width * 0.06,
    light
  ) +
  ridgeLayers(size, random, { count: 6, from: far, to: near, start: 0.45, roughness: 0.07 });

const forest = (size, random, [high, low, light, far, near]) =>
  backdrop(size, [high, low, light]) +
  orb(size.width * 0.5, size.height * 0.3, size.width * 0.08, light) +
  range(6)
    .map((layer) => {
      const depth = layer / 5;
      const base = size.height * (0.6 + depth * 0.48);
      const color = mix(far, near, depth);
      const trees = range(26 - layer * 3)
        .map(() =>
          pine(
            random.between(0, size.width),
            base,
            size.height * random.between(0.12, 0.2) * (1 + depth * 1.5),
            color
          )
        )
        .join("");
      return `${trees}<rect y="${base - size.height * 0.03}" width="${size.width}" height="${size.height}" fill="${color}"/>`;
    })
    .join("");

const dunes = (size, random, [high, low, light, far, near]) => {
  const layers = range(5).map((layer) => {
    const base = size.height * (0.46 + layer * 0.12);
    const swell = size.height * random.between(0.05, 0.1);
    const phase = random.between(0, 6.28);
    const line = range(81).map((step) => {
      const angle = (step / 80) * 4.2 + phase;
      const lift = swell * (Math.sin(angle) + 0.35 * Math.sin(angle * 2 + 0.9));
      return `${((size.width * step) / 80).toFixed(1)},${(base - lift).toFixed(1)}`;
    });
    const color = mix(far, near, layer / 4);
    return `<defs>${linear(`dune${layer}`, [mix(color, light, 0.55), color, mix(color, near, 0.6)])}</defs><polygon points="0,${size.height} ${line.join(" ")} ${size.width},${size.height}" fill="url(#dune${layer})"/>`;
  });
  return (
    backdrop(size, [high, low, light]) +
    orb(size.width * random.between(0.3, 0.7), size.height * 0.24, size.width * 0.07, light) +
    layers.join("")
  );
};

const seascape = (size, random, [high, low, light, far, near]) => {
  const horizon = size.height * 0.52;
  const centre = size.width * random.between(0.35, 0.65);
  const glints = range(70)
    .map(() => {
      const depth = random.between(0, 1) ** 1.6;
      const spread = size.width * (0.05 + depth * 0.2);
      const length = size.width * random.between(0.02, 0.09) * (0.5 + depth * 1.6);
      return `<rect x="${centre + random.between(-spread, spread) - length / 2}" y="${horizon + 4 + depth * size.height * 0.44}" width="${length}" height="${2 + depth * 5}" rx="3" fill="${light}" opacity="${0.85 - depth * 0.5}"/>`;
    })
    .join("");
  return `${backdrop(size, [high, low, light])}${orb(centre, horizon - size.width * 0.1, size.width * 0.1, light)}${ridgeLayers({ width: size.width, height: horizon }, random, { count: 2, from: low, to: far, start: 0.93, roughness: 0.03 })}<defs>${linear("sea", [far, near])}</defs><rect y="${horizon}" width="${size.width}" height="${size.height - horizon}" fill="url(#sea)"/>${glints}`;
};

const nebula = (size, random, [high, low, light, far, near]) => {
  const clouds = [low, light, far, low, light]
    .map(
      (color) =>
        `<ellipse cx="${size.width * random.between(0.15, 0.85)}" cy="${size.height * random.between(0.15, 0.85)}" rx="${size.width * random.between(0.2, 0.42)}" ry="${size.height * random.between(0.08, 0.2)}" transform="rotate(${random.between(-40, 40)} ${size.width / 2} ${size.height / 2})" fill="${color}" opacity="0.6" filter="url(#haze)"/>`
    )
    .join("");
  const radius = size.width * random.between(0.13, 0.2);
  const x = size.width * random.between(0.3, 0.7);
  const y = size.height * random.between(0.35, 0.65);
  return `${backdrop(size, [high, near])}<defs>${blur("haze", 70)}<radialGradient id="planet" cx="0.32" cy="0.3" r="0.8"><stop offset="0" stop-color="${light}"/><stop offset="0.55" stop-color="${far}"/><stop offset="1" stop-color="${near}"/></radialGradient></defs>${clouds}${stars(size, random, 260)}<circle cx="${x}" cy="${y}" r="${radius}" fill="url(#planet)"/><ellipse cx="${x}" cy="${y}" rx="${radius * 1.9}" ry="${radius * 0.34}" transform="rotate(-18 ${x} ${y})" fill="none" stroke="${light}" stroke-width="${radius * 0.06}" stroke-dasharray="${radius * 3.95} ${radius * 2.2}" stroke-dashoffset="${radius * 0.95}" opacity="0.85"/>`;
};

const aurora = (size, random, [high, low, light, far, near]) => {
  const sways = range(3).map(() => ({
    phase: random.between(0, 6.28),
    frequency: random.between(3, 6)
  }));
  const curtains = sways
    .flatMap(({ phase, frequency }, curtain) =>
      range(90).map((step) => {
        const x = (size.width * step) / 88;
        const fold = Math.sin((step / 90) * frequency + phase);
        const foot = size.height * (0.4 + curtain * 0.08 + fold * 0.08);
        const height = size.height * (0.2 + 0.12 * Math.sin(step * 0.45 + phase));
        return `<rect x="${x}" y="${foot - height}" width="${size.width / 60}" height="${height}" fill="url(#ray${curtain % 2})" opacity="${0.3 + 0.35 * Math.abs(Math.sin(step * 0.31 + phase))}"/>`;
      })
    )
    .join("");
  const trees = range(24)
    .map(() =>
      pine(
        random.between(0, size.width),
        size.height * 1.01,
        size.height * random.between(0.1, 0.26),
        near
      )
    )
    .join("");
  return `${backdrop(size, [high, mix(high, far, 0.5)])}<defs>${blur("veil", 5)}${ray("ray0", light)}${ray("ray1", low)}</defs>${stars(size, random, 160)}<g filter="url(#veil)">${curtains}</g>${ridgeLayers(size, random, { count: 3, from: mix(high, far, 0.6), to: near, start: 0.66, roughness: 0.05 })}${trees}`;
};

const city = (size, random, [high, low, light, far, near]) => {
  const rows = range(3)
    .map((layer) => {
      const color = mix(far, near, layer / 2);
      let x = -20;
      let blocks = "";
      while (x < size.width) {
        const width = size.width * random.between(0.06, 0.13);
        const top = size.height * random.between(0.34 + layer * 0.13, 0.6 + layer * 0.12);
        const windows = range(Math.floor((size.height - top) / 26))
          .flatMap((row) =>
            range(Math.floor(width / 20)).map((column) => ({
              left: x + 7 + column * 20,
              up: top + 14 + row * 26
            }))
          )
          .filter(() => random.between(0, 1) < 0.16 + layer * 0.14)
          .map(
            ({ left, up }) =>
              `<rect x="${left}" y="${up}" width="8" height="12" fill="${light}" opacity="${random.between(0.45, 1)}"/>`
          )
          .join("");
        blocks += `<rect x="${x}" y="${top}" width="${width}" height="${size.height}" fill="${color}"/>${windows}`;
        x += width + random.between(0, 10);
      }
      return blocks;
    })
    .join("");
  return (
    backdrop(size, [high, low, light]) +
    orb(size.width * random.between(0.25, 0.75), size.height * 0.2, size.width * 0.07, light) +
    rows
  );
};

const stillLife = (size, random, [high, low, light, far, near]) => {
  const table = size.height * 0.72;
  const unit = Math.min(size.width, size.height * 0.95) * 0.1;
  const shaded = (id, color) =>
    `<radialGradient id="${id}" cx="0.35" cy="0.3" r="0.85"><stop offset="0" stop-color="${mix(color, "#ffffff", 0.45)}"/><stop offset="0.5" stop-color="${color}"/><stop offset="1" stop-color="${mix(color, "#101018", 0.5)}"/></radialGradient>`;
  const shadow = (x, y, radius) =>
    `<ellipse cx="${x + radius * 0.7}" cy="${y}" rx="${radius * 1.5}" ry="${radius * 0.26}" fill="#101018" opacity="0.35" filter="url(#soft)"/>`;
  const vaseX = size.width * random.between(0.36, 0.46);
  const foot = table + unit * 0.9;
  const stems = range(7)
    .map((index) => {
      const lean = (index - 3) * unit * 0.62;
      const tip = foot - unit * random.between(5.6, 7);
      return `<path d="M${vaseX} ${foot - unit * 3.6} Q${vaseX + lean * 0.3} ${tip + unit * 1.5} ${vaseX + lean} ${tip}" stroke="${mix(near, far, 0.4)}" stroke-width="5" fill="none"/><circle cx="${vaseX + lean}" cy="${tip}" r="${unit * random.between(0.32, 0.5)}" fill="url(#${index % 2 ? "bloom" : "fruit"})"/>`;
    })
    .join("");
  const vase = `<path d="M${vaseX - unit * 0.45} ${foot - unit * 3.8} C${vaseX - unit * 0.3} ${foot - unit * 2.8} ${vaseX - unit * 1.5} ${foot - unit * 2.3} ${vaseX - unit * 1.2} ${foot - unit} Q${vaseX - unit} ${foot} ${vaseX - unit * 0.6} ${foot} H${vaseX + unit * 0.6} Q${vaseX + unit} ${foot} ${vaseX + unit * 1.2} ${foot - unit} C${vaseX + unit * 1.5} ${foot - unit * 2.3} ${vaseX + unit * 0.3} ${foot - unit * 2.8} ${vaseX + unit * 0.45} ${foot - unit * 3.8} Z" fill="url(#vase)"/>`;
  const fruit = [2.5, 3.7, 3.1]
    .map((offset, index) => {
      const radius = unit * random.between(0.62, 0.78);
      const x = vaseX + unit * offset;
      const y = foot + unit * (index === 2 ? 0.55 : 0.05);
      return `${shadow(x, y, radius)}<circle cx="${x}" cy="${y - radius}" r="${radius}" fill="url(#${index === 1 ? "bloom" : "fruit"})"/>`;
    })
    .join("");
  return `${backdrop(size, [high, low])}<defs>${blur("soft", 9)}${shaded("vase", far)}${shaded("fruit", light)}${shaded("bloom", mix(light, far, 0.45))}${linear("table", [mix(near, low, 0.35), near])}</defs><circle cx="${size.width * 0.68}" cy="${size.height * 0.34}" r="${unit * 2.4}" fill="${mix(low, light, 0.4)}" opacity="0.7"/><rect y="${table}" width="${size.width}" height="${size.height}" fill="url(#table)"/>${shadow(vaseX, foot, unit * 1.1)}${stems}${vase}${fruit}`;
};

const geometric = (size, random, palette) => {
  const cell = size.width / 6;
  const tiles = range(Math.ceil(size.height / cell)).flatMap((row) =>
    range(6).map((column) => {
      const x = column * cell;
      const y = row * cell;
      const [ground, shape, accent] = [
        random.pick(palette),
        random.pick(palette),
        random.pick(palette)
      ];
      const forms = [
        `<path d="M${x} ${y} H${x + cell} A${cell} ${cell} 0 0 1 ${x} ${y + cell} Z" fill="${shape}"/>`,
        `<path d="M${x + cell} ${y + cell} V${y} A${cell} ${cell} 0 0 0 ${x} ${y + cell} Z" fill="${shape}"/>`,
        `<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.4}" fill="${shape}"/><circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.18}" fill="${accent}"/>`,
        `<path d="M${x} ${y + cell} L${x + cell} ${y} V${y + cell} Z" fill="${shape}"/>`,
        `<path d="M${x} ${y + cell / 2} A${cell / 2} ${cell / 2} 0 0 1 ${x + cell} ${y + cell / 2} Z" fill="${shape}"/><path d="M${x} ${y + cell} A${cell / 2} ${cell / 2} 0 0 1 ${x + cell} ${y + cell} Z" fill="${accent}"/>`
      ];
      return `<rect x="${x}" y="${y}" width="${cell + 1}" height="${cell + 1}" fill="${ground}"/>${random.pick(forms)}`;
    })
  );
  return tiles.join("");
};

const contours = (size, random, [high, low, light, far, near]) => {
  const centres = range(3).map(() => ({
    x: size.width * random.between(0.15, 0.85),
    y: size.height * random.between(0.15, 0.85),
    phase: random.between(0, 6.28)
  }));
  const rings = range(34)
    .reverse()
    .map((ring) => {
      const [centre] = centres;
      const radius = size.width * 0.035 * (ring + 1);
      const points = range(120).map((step) => {
        const angle = (step / 120) * 6.2832;
        const wobble =
          1 +
          0.16 * Math.sin(angle * 3 + centre.phase + ring * 0.12) +
          0.09 * Math.sin(angle * 5 + centres[1].phase - ring * 0.17);
        return `${(centre.x + Math.cos(angle) * radius * wobble).toFixed(1)},${(centre.y + Math.sin(angle) * radius * wobble).toFixed(1)}`;
      });
      const depth = ring / 33;
      const fill =
        depth < 0.5 ? mix(light, low, depth * 2) : mix(low, depth < 0.8 ? far : near, depth);
      return `<polygon points="${points.join(" ")}" fill="${fill}" stroke="${mix(fill, high, 0.35)}" stroke-width="2"/>`;
    })
    .join("");
  return `${backdrop(size, [high, near])}${rings}`;
};

const SCENES = {
  mountains,
  forest,
  dunes,
  seascape,
  nebula,
  aurora,
  city,
  stillLife,
  geometric,
  contours
};

const grain = ({ width, height }) =>
  `<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.55 0"/></filter><rect width="${width}" height="${height}" filter="url(#grain)" opacity="0.13"/>`;

export function renderScene({ scene, seed, palette, width, height }) {
  const size = { width, height };
  const artwork = SCENES[scene](size, createRandom(seed), palette);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${artwork}${grain(size)}</svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 92 }).toBuffer();
}
