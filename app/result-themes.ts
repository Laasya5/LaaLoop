import { LayoutBackground, PhotoDecoration, PhotoFilter, ResultTheme } from "./types";

export interface ResultThemePreset {
  id: ResultTheme;
  name: string;
  description: string;
  swatch: string;
  frame: "polaroid" | "vintage" | "white" | "black";
  background: LayoutBackground;
  decoration: PhotoDecoration;
  filter: PhotoFilter;
}

export const resultThemes: ResultThemePreset[] = [
  {
    id: "classic-polaroid",
    name: "Classic Polaroid",
    description: "Ivory frames and soft shadows",
    swatch: "linear-gradient(135deg,#fffdf7 0 48%,#eee8dd 49% 100%)",
    frame: "polaroid",
    background: "cream",
    decoration: "none",
    filter: "original",
  },
  {
    id: "vintage-film",
    name: "Vintage Film",
    description: "Faded tones and aged cream",
    swatch: "linear-gradient(135deg,#e9d8b8,#c8ad83)",
    frame: "vintage",
    background: "butter",
    decoration: "none",
    filter: "vintage-film",
  },
  {
    id: "minimal-editorial",
    name: "Minimal Editorial",
    description: "Clean white and monochrome",
    swatch: "linear-gradient(135deg,#fff 0 49%,#292923 50% 100%)",
    frame: "white",
    background: "white",
    decoration: "none",
    filter: "classic-bw",
  },
  {
    id: "scrapbook-memories",
    name: "Scrapbook Memories",
    description: "Pastels, tape and little stickers",
    swatch: "linear-gradient(135deg,#f1dcd5 0 34%,#e5def0 35% 67%,#f2e7c9 68%)",
    frame: "polaroid",
    background: "blush",
    decoration: "washi",
    filter: "warm-retro",
  },
  {
    id: "retro-photo-studio",
    name: "Retro Photo Studio",
    description: "Classic black-and-white studio",
    swatch: "linear-gradient(135deg,#171717 0 38%,#fffdf7 39% 66%,#8d877d 67%)",
    frame: "black",
    background: "white",
    decoration: "none",
    filter: "classic-bw",
  },
  {
    id: "soft-romantic",
    name: "Soft Romantic",
    description: "Blush, rose and delicate hearts",
    swatch: "linear-gradient(135deg,#f1dcd5,#d99a98)",
    frame: "vintage",
    background: "blush",
    decoration: "hearts",
    filter: "warm-retro",
  },
  {
    id: "y2k-memories",
    name: "Y2K Memories",
    description: "Silver, lavender and playful stars",
    swatch: "linear-gradient(135deg,#d9dce6,#e5def0 55%,#cde4ef)",
    frame: "white",
    background: "lavender",
    decoration: "stars",
    filter: "cool-film",
  },
  {
    id: "darkroom",
    name: "Darkroom",
    description: "Charcoal, monochrome and gallery white",
    swatch: "linear-gradient(135deg,#171717,#343434 56%,#f5f0e7 57%)",
    frame: "black",
    background: "midnight",
    decoration: "none",
    filter: "classic-bw",
  },
];

export const resultFilters: { id: PhotoFilter; name: string; description: string }[] = [
  { id: "original", name: "Original", description: "Keep the original colors" },
  { id: "classic-bw", name: "Classic B&W", description: "True grayscale conversion" },
  { id: "vintage-film", name: "Vintage Film", description: "Warm faded film with grain" },
  { id: "warm-retro", name: "Warm Retro", description: "Soft, warm color" },
  { id: "soft-sepia", name: "Soft Sepia", description: "Gentle sepia tones" },
  { id: "cool-film", name: "Cool Film", description: "Subtle cool blue tint" },
  { id: "dreamy-fade", name: "Dreamy Fade", description: "Soft contrast and lifted shadows" },
  { id: "high-contrast", name: "High Contrast", description: "Crisp, punchy tones" },
  { id: "faded-memories", name: "Faded Memories", description: "Muted, faded vintage colors" },
];

export function getResultTheme(theme: ResultTheme) {
  return resultThemes.find((item) => item.id === theme) ?? resultThemes[0];
}

export function drawResultThemeAccents(ctx: CanvasRenderingContext2D, width: number, height: number, theme: ResultTheme) {
  ctx.save();
  if (theme === "vintage-film") {
    let seed = 431;
    const speckCount = Math.min(900, Math.floor(width * height / 8500));
    ctx.fillStyle = "rgba(107, 81, 49, .075)";
    for (let index = 0; index < speckCount; index += 1) {
      seed = (seed * 1664525 + 1013904223) | 0;
      const x = (seed >>> 0) % width;
      seed = (seed * 1664525 + 1013904223) | 0;
      const y = (seed >>> 0) % height;
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (theme === "minimal-editorial") {
    ctx.strokeStyle = "rgba(38, 35, 31, .12)";
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, Math.max(0, width - 48), Math.max(0, height - 48));
  } else if (theme === "y2k-memories") {
    ctx.strokeStyle = "rgba(117, 129, 165, .5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(36, 36);
    ctx.lineTo(Math.min(width - 36, 180), 36);
    ctx.moveTo(width - 36, height - 36);
    ctx.lineTo(Math.max(36, width - 180), height - 36);
    ctx.stroke();
  } else if (theme === "darkroom") {
    ctx.strokeStyle = "rgba(255, 253, 247, .45)";
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, Math.max(0, width - 48), Math.max(0, height - 48));
  }
  ctx.restore();
}

export function getPhotoFilterCss(filter: PhotoFilter) {
  const filters: Record<PhotoFilter, string> = {
    original: "none",
    "classic-bw": "grayscale(1)",
    "vintage-film": "sepia(.32) saturate(.82) contrast(.9) brightness(1.04)",
    "warm-retro": "sepia(.16) saturate(1.2) contrast(.96)",
    "soft-sepia": "sepia(.58) saturate(.8) contrast(.94)",
    "cool-film": "saturate(.88) hue-rotate(12deg) contrast(.96)",
    "dreamy-fade": "saturate(.82) contrast(.82) brightness(1.06)",
    "high-contrast": "contrast(1.32) saturate(1.05)",
    "faded-memories": "sepia(.12) saturate(.72) contrast(.82) brightness(1.06)",
  };
  return filters[filter];
}

function clampColor(value: number) {
  return Math.max(0, Math.min(255, value));
}

export function applyPhotoFilter(imageData: ImageData, filter: PhotoFilter, seed = 0) {
  const pixels = imageData.data;
  let noiseState = (seed + 1) | 0;
  const contrast = (value: number, amount: number) => (value - 128) * amount + 128;
  const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

  for (let index = 0; index < pixels.length; index += 4) {
    let red = pixels[index];
    let green = pixels[index + 1];
    let blue = pixels[index + 2];
    const gray = red * 0.2126 + green * 0.7152 + blue * 0.0722;
    let grain = 0;

    switch (filter) {
      case "classic-bw":
        red = green = blue = gray;
        break;
      case "vintage-film": {
        const sepiaRed = red * 0.393 + green * 0.769 + blue * 0.189;
        const sepiaGreen = red * 0.349 + green * 0.686 + blue * 0.168;
        const sepiaBlue = red * 0.272 + green * 0.534 + blue * 0.131;
        red = contrast(mix(red, sepiaRed, 0.55) + 10, 0.9) + 5;
        green = contrast(mix(green, sepiaGreen, 0.55) + 6, 0.9) + 5;
        blue = contrast(mix(blue, sepiaBlue, 0.55), 0.9) + 5;
        grain = 5;
        break;
      }
      case "warm-retro":
        red = contrast(red * 1.05 + 5, 0.97);
        green = contrast(green * 1.01 + 2, 0.97);
        blue = contrast(blue * 0.93, 0.97);
        break;
      case "soft-sepia": {
        const sepiaRed = red * 0.393 + green * 0.769 + blue * 0.189;
        const sepiaGreen = red * 0.349 + green * 0.686 + blue * 0.168;
        const sepiaBlue = red * 0.272 + green * 0.534 + blue * 0.131;
        red = contrast(mix(red, sepiaRed, 0.68) + 4, 0.94);
        green = contrast(mix(green, sepiaGreen, 0.68) + 2, 0.94);
        blue = contrast(mix(blue, sepiaBlue, 0.68), 0.94);
        break;
      }
      case "cool-film":
        red = contrast(red * 0.94, 0.96);
        green = contrast(green * 1.01 + 2, 0.96);
        blue = contrast(blue * 1.08 + 7, 0.96);
        break;
      case "dreamy-fade":
        red = contrast(red, 0.78) + 13;
        green = contrast(green, 0.78) + 13;
        blue = contrast(blue, 0.78) + 13;
        break;
      case "high-contrast":
        red = contrast(red, 1.38);
        green = contrast(green, 1.38);
        blue = contrast(blue, 1.38);
        break;
      case "faded-memories":
        red = contrast(mix(red, gray, 0.12) + 10, 0.8) + 8;
        green = contrast(mix(green, gray, 0.12) + 8, 0.8) + 8;
        blue = contrast(mix(blue, gray, 0.12) + 4, 0.8) + 8;
        grain = 2;
        break;
      case "original":
        continue;
    }

    if (grain > 0) {
      noiseState = (noiseState * 1664525 + 1013904223) | 0;
      const noise = ((noiseState >>> 24) - 128) / 128 * grain;
      red += noise;
      green += noise;
      blue += noise;
    }

    pixels[index] = clampColor(red);
    pixels[index + 1] = clampColor(green);
    pixels[index + 2] = clampColor(blue);
  }
}
