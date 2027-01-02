import { CapturedPhoto, LayoutType, PhotoboothConfig } from "./types";
import { applyPhotoFilter, drawResultThemeAccents } from "./result-themes";

interface CardSize {
  width: number;
  height: number;
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function loadPhoto(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function loadLogo(): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = "/laaloop-logo.png";
  await image.decode();
  return image;
}

function drawLogoBadge(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement,
  x: number,
  y: number,
  width: number,
) {
  const height = width * logo.naturalHeight / logo.naturalWidth;
  const padding = Math.max(4, Math.round(width * 0.045));
  ctx.save();
  ctx.fillStyle = "rgba(255, 253, 247, .9)";
  ctx.fillRect(x - padding, y - padding, width + padding * 2, height + padding * 2);
  ctx.drawImage(logo, x, y, width, height);
  ctx.restore();
}

function framePadding(width: number, config: PhotoboothConfig) {
  return config.frame === "borderless" ? 0 : Math.max(14, Math.round(width * 0.045));
}

function photoCaption(photo: CapturedPhoto, config: PhotoboothConfig, index: number) {
  if (photo.caption !== undefined) return photo.caption.trim();
  return config.title.trim() || `Memory ${String(index + 1).padStart(2, "0")}`;
}

function drawFilteredCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  filter: PhotoboothConfig["photoFilter"],
  seed: number,
  pixelScale = 1,
) {
  const outputWidth = Math.max(1, Math.round(width * pixelScale));
  const outputHeight = Math.max(1, Math.round(height * pixelScale));
  const buffer = document.createElement("canvas");
  buffer.width = outputWidth;
  buffer.height = outputHeight;
  const bufferContext = buffer.getContext("2d", { willReadFrequently: true });
  if (!bufferContext) throw new Error("Could not prepare the filtered photo.");

  const sourceAspect = image.naturalWidth / image.naturalHeight;
  const targetAspect = outputWidth / outputHeight;
  let sourceX = 0;
  let sourceY = 0;
  let sourceWidth = image.naturalWidth;
  let sourceHeight = image.naturalHeight;
  if (sourceAspect > targetAspect) {
    sourceWidth = image.naturalHeight * targetAspect;
    sourceX = (image.naturalWidth - sourceWidth) / 2;
  } else {
    sourceHeight = image.naturalWidth / targetAspect;
    sourceY = (image.naturalHeight - sourceHeight) / 2;
  }
  bufferContext.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, outputWidth, outputHeight);
  if (filter !== "original") {
    const pixels = bufferContext.getImageData(0, 0, outputWidth, outputHeight);
    applyPhotoFilter(pixels, filter, seed);
    bufferContext.putImageData(pixels, 0, 0);
  }
  ctx.drawImage(buffer, x, y, width, height);
}

function frameFooter(width: number, config: PhotoboothConfig, hasCaption: boolean) {
  const padding = framePadding(width, config);
  if (config.frame === "polaroid") return width * 0.16;
  return hasCaption ? Math.max(padding, width * 0.14) : padding;
}

function getExportScale(width: number, height: number) {
  const scale = Math.min(2, 16000 / width, 16000 / height, Math.sqrt(32_000_000 / (width * height)));
  if (scale < 1) throw new Error("This photo layout is too large to export at high quality.");
  return scale;
}

function getCardSize(
  image: HTMLImageElement,
  width: number,
  config: PhotoboothConfig,
  imageAspectRatio?: number,
  hasCaption = false
): CardSize {
  const padding = framePadding(width, config);
  const innerWidth = width - padding * 2;
  const imageHeight = innerWidth / (imageAspectRatio ?? image.naturalWidth / image.naturalHeight);
  const footer = frameFooter(width, config, hasCaption);
  return { width, height: Math.ceil(padding + imageHeight + footer) };
}

function drawFramedPhoto(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  photo: CapturedPhoto,
  config: PhotoboothConfig,
  index: number,
  x: number,
  y: number,
  width: number,
  rotation = 0,
  imageAspectRatio?: number,
  reserveCaption = false,
  pixelScale = 1,
) {
  const caption = photoCaption(photo, config, index);
  const hasCaption = caption.length > 0 || reserveCaption;
  const size = getCardSize(image, width, config, imageAspectRatio, hasCaption);
  const padding = framePadding(width, config);
  const imageWidth = width - padding * 2;
  const imageHeight = imageWidth / (imageAspectRatio ?? image.naturalWidth / image.naturalHeight);
  const footer = frameFooter(width, config, hasCaption);

  ctx.save();
  ctx.translate(x + width / 2, y + size.height / 2);
  ctx.rotate(rotation);
  ctx.translate(-(x + width / 2), -(y + size.height / 2));
  ctx.shadowColor = `rgba(35, 29, 22, ${config.shadow / 100})`;
  ctx.shadowBlur = config.shadow / 3;
  ctx.shadowOffsetY = config.shadow / 8;
  ctx.fillStyle = config.frame === "black"
    ? "#171717"
    : config.frame === "vintage"
      ? "#e9d8b8"
      : "#fffdf7";
  ctx.fillRect(x, y, width, size.height);
  ctx.shadowColor = "transparent";

  if (config.frame === "vintage") {
    ctx.strokeStyle = "#b69b72";
    ctx.lineWidth = Math.max(2, Math.round(width * 0.008));
    ctx.strokeRect(x + padding / 2, y + padding / 2, width - padding, size.height - padding);
  }

  const imageX = x + padding;
  const imageY = y + padding;
  roundedRectPath(ctx, imageX, imageY, imageWidth, imageHeight, config.frame === "borderless" ? 0 : config.cornerRadius);
  ctx.save();
  ctx.clip();
  drawFilteredCover(ctx, image, imageX, imageY, imageWidth, imageHeight, config.photoFilter, index, pixelScale);
  ctx.restore();

  if (config.frame === "polaroid") {
    ctx.fillStyle = "#66594c";
    ctx.textAlign = "center";
    ctx.font = `600 ${Math.max(14, Math.round(width * 0.025))}px Georgia, serif`;
    if (caption) ctx.fillText(caption, x + width / 2, imageY + imageHeight + footer * 0.52, imageWidth);
    if (config.timestamp) {
      ctx.fillStyle = "#8b8072";
      ctx.font = `500 ${Math.max(10, Math.round(width * 0.012))}px Arial, sans-serif`;
      ctx.fillText(new Date(photo.timestamp).toLocaleString(), x + width / 2, imageY + imageHeight + footer * 0.8, imageWidth);
    }
  } else {
    ctx.textAlign = "center";
    if (caption) {
      ctx.fillStyle = config.frame === "black" ? "#f5f0e7" : config.frame === "vintage" ? "#746247" : "#66594c";
      ctx.font = `600 ${Math.max(12, Math.round(width * 0.022))}px Georgia, serif`;
      const captionY = imageY + imageHeight + footer * (config.frame === "vintage" && config.timestamp ? 0.43 : 0.62);
      ctx.fillText(caption, x + width / 2, captionY, imageWidth);
    }
    if (config.frame === "vintage" && config.timestamp) {
      ctx.fillStyle = "#746247";
      ctx.font = `500 ${Math.max(10, Math.round(width * 0.014))}px Georgia, serif`;
      ctx.fillText(new Date(photo.timestamp).toLocaleDateString(), x + width / 2, y + size.height - padding * 0.3, imageWidth);
    }
  }
  ctx.restore();
  return size;
}

function createBlob(canvas: HTMLCanvasElement, message: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error(message)), "image/jpeg", 0.94);
  });
}

function layoutColumns(layout: LayoutType, count: number) {
  if (layout === "strip") return 1;
  if (layout === "contact") return Math.min(3, count);
  return Math.min(2, count);
}

function layoutRotation(layout: LayoutType, index: number, degrees: number) {
  const directions = [-1, 0.7, -0.55, 1, -0.8, 0.6, -1, 0.75];
  if (layout === "polaroids" || layout === "scrapbook" || layout === "custom") {
    const multiplier = layout === "scrapbook" ? 1.25 : 1;
    return directions[index % directions.length] * degrees * multiplier * Math.PI / 180;
  }
  return 0;
}

function drawFilmPerforations(ctx: CanvasRenderingContext2D, width: number, height: number, margin: number, background: string) {
  ctx.fillStyle = "#292923";
  ctx.fillRect(0, 0, width, 48);
  ctx.fillRect(0, height - 48, width, 48);
  ctx.fillStyle = background;
  const hole = 18;
  for (let x = margin; x < width - margin; x += 38) {
    ctx.fillRect(x, 18, hole, 12);
    ctx.fillRect(x, height - 30, hole, 12);
  }
}

export function drawDecorations(ctx: CanvasRenderingContext2D, width: number, height: number, decoration: PhotoboothConfig["decoration"]) {
  if (decoration === "none") return;
  const points = [
    [34, 48], [width - 34, 54], [42, height - 48], [width - 42, height - 52],
    [width / 2, 28], [width / 2, height - 28],
  ];
  points.forEach(([x, y], index) => {
    ctx.save();
    ctx.translate(x, y);
    if (decoration === "sparkles" || decoration === "stars") {
      ctx.fillStyle = index % 2 ? "#d28a69" : "#c2a15f";
      ctx.beginPath();
      const pointsCount = decoration === "stars" ? 10 : 8;
      for (let point = 0; point < pointsCount; point += 1) {
        const radius = point % 2 === 0 ? 13 : decoration === "stars" ? 6 : 4;
        const angle = point * Math.PI / (pointsCount / 2) - Math.PI / 2;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (point === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (decoration === "hearts") {
      ctx.scale(0.7, 0.7);
      ctx.fillStyle = index % 2 ? "#dc7158" : "#c97f76";
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.bezierCurveTo(-22, -5, -12, -20, 0, -9);
      ctx.bezierCurveTo(12, -20, 22, -5, 0, 9);
      ctx.fill();
    } else if (decoration === "confetti") {
      ctx.rotate(index * 0.7);
      ctx.fillStyle = ["#dc7158", "#c5a15e", "#82927c", "#d29479"][index % 4];
      ctx.fillRect(-5, -9, 10, 18);
    } else if (decoration === "flowers") {
      ctx.fillStyle = index % 2 ? "#e4a4a0" : "#e2c47b";
      for (let petal = 0; petal < 6; petal += 1) {
        ctx.save();
        ctx.rotate(petal * Math.PI / 3);
        ctx.beginPath();
        ctx.ellipse(0, -8, 5, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#b88a52";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (decoration === "washi") {
      ctx.rotate(index % 2 ? 0.42 : -0.42);
      ctx.fillStyle = index % 2 ? "rgba(220,113,88,.62)" : "rgba(197,161,94,.66)";
      ctx.fillRect(-23, -7, 46, 14);
    } else {
      ctx.strokeStyle = "#81917b";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.bezierCurveTo(-3, -14, 4, 15, 13, -5);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function getBackgroundColor(background: PhotoboothConfig["layoutBackground"]) {
  return {
    cream: "#eee8dd",
    blush: "#f1dcd5",
    sage: "#dfe6dc",
    midnight: "#292923",
    lavender: "#e5def0",
    sky: "#dce9ef",
    butter: "#f2e7c9",
    white: "#fffdf8",
  }[background];
}

export async function makeFramedPhoto(
  photo: CapturedPhoto,
  config: PhotoboothConfig,
  index: number
): Promise<Blob> {
  const image = await loadPhoto(photo.blob);
  let logo: HTMLImageElement | null = null;
  try {
    logo = await loadLogo();
    const width = Math.min(1400, image.naturalWidth + framePadding(image.naturalWidth, config) * 2);
    const size = getCardSize(image, width, config, undefined, photoCaption(photo, config, index).length > 0);
    const pixelScale = getExportScale(width, size.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * pixelScale);
    canvas.height = Math.ceil(size.height * pixelScale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare the framed photo for download.");
    ctx.scale(pixelScale, pixelScale);
    ctx.fillStyle = config.layoutBackground === "midnight" ? "#171717" : "#fffdf7";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawFramedPhoto(ctx, image, photo, config, index, 0, 0, width, 0, undefined, false, pixelScale);
    const logoWidth = Math.min(160, Math.max(64, Math.round(width * 0.14)));
    const padding = framePadding(width, config);
    drawLogoBadge(ctx, logo, width - padding - logoWidth - 12, padding + 12, logoWidth);
    return await createBlob(canvas, "The framed photo could not be exported.");
  } finally {
    URL.revokeObjectURL(image.src);
    if (logo) logo.src = "";
  }
}

export async function makePhotoLayout(photos: CapturedPhoto[], config: PhotoboothConfig): Promise<Blob> {
  if (photos.length === 0) throw new Error("There are no photos to export.");
  const images: HTMLImageElement[] = [];
  let logo: HTMLImageElement | null = null;
  try {
    for (const photo of photos) images.push(await loadPhoto(photo.blob));
    logo = await loadLogo();

    const columns = layoutColumns(config.layout, images.length);
    const rows = Math.ceil(images.length / columns);
    const cardWidth = Math.max(320, Math.min(640, Math.round(480 * config.photoSize / 24)));
    const contactAspectRatio = config.layout === "contact" ? 16 / 9 : undefined;
    const reserveCaption = photos.some((photo, index) => photoCaption(photo, config, index).length > 0);
    const firstCard = getCardSize(images[0], cardWidth, config, contactAspectRatio, reserveCaption);
    const margin = 96;
    const gap = config.layout === "scrapbook" ? -34 : config.layout === "polaroids" ? 54 : 32;
    const filmBand = config.layout === "contact" ? 48 : 0;
    const layoutWidth = Math.ceil(margin * 2 + columns * cardWidth + (columns - 1) * gap);
    const layoutHeight = Math.ceil(margin * 2 + rows * firstCard.height + (rows - 1) * gap + filmBand * 2);
    const pixelScale = getExportScale(layoutWidth, layoutHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(layoutWidth * pixelScale);
    canvas.height = Math.ceil(layoutHeight * pixelScale);

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare the photo layout for download.");
    ctx.scale(pixelScale, pixelScale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const backgroundColor = getBackgroundColor(config.layoutBackground);
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, layoutWidth, layoutHeight);
    drawResultThemeAccents(ctx, layoutWidth, layoutHeight, config.resultTheme);
    if (config.layout === "contact") drawFilmPerforations(ctx, layoutWidth, layoutHeight, margin, backgroundColor);
    drawDecorations(ctx, layoutWidth, layoutHeight, config.decoration);
    const logoWidth = 120;
    const logoY = config.layout === "contact" ? filmBand + 4 : 0;
    drawLogoBadge(ctx, logo, (layoutWidth - logoWidth) / 2, logoY, logoWidth);

    images.forEach((image, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = margin + column * (cardWidth + gap);
      const y = margin + filmBand + row * (firstCard.height + gap);
      const photo = photos[index];
      drawFramedPhoto(ctx, image, photo, config, index, x, y, cardWidth, layoutRotation(config.layout, index, config.rotation), contactAspectRatio, reserveCaption, pixelScale);
    });

    return await createBlob(canvas, "The selected photo layout could not be exported.");
  } finally {
    images.forEach((image) => URL.revokeObjectURL(image.src));
    if (logo) logo.src = "";
  }
}
