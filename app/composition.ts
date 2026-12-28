import { CapturedPhoto, PhotoboothConfig } from "./types";

export function selectMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const types = [
    "video/mp4",
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4;codecs=avc1.42E01E",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9,opus",
    "video/webm",
  ];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

export function combineWithAudio(canvasStream: MediaStream, cameraStream: MediaStream, enabled: boolean) {
  const combined = new MediaStream(canvasStream.getVideoTracks());
  if (enabled) {
    cameraStream.getAudioTracks().forEach((track) => combined.addTrack(track));
  }
  return combined;
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  config: PhotoboothConfig,
  photoIndex: number
) {
  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  const rotations = [-3, 4, -5, 3];
  const angle = (config.layout === "custom" ? config.rotation : rotations[photoIndex % rotations.length]) * Math.PI / 180;
  ctx.rotate(config.layout === "polaroids" || config.layout === "scrapbook" ? angle : 0);

  ctx.shadowColor = `rgba(30, 24, 18, ${config.shadow / 100})`;
  ctx.shadowBlur = config.shadow / 3;
  ctx.shadowOffsetY = config.shadow / 8;

  const frame = config.frame === "borderless" ? 0 : config.frame === "polaroid" ? width * 0.055 : width * 0.035;
  ctx.fillStyle = config.frame === "black" ? "#171717" : "#fdfbf7";
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, config.cornerRadius);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.clip();

  const innerWidth = width - frame * 2;
  const innerHeight = height - frame * 2 - (config.frame === "polaroid" ? frame * 2 : 0);
  const scale = Math.min(innerWidth / image.naturalWidth, innerHeight / image.naturalHeight);
  const imageWidth = image.naturalWidth * scale;
  const imageHeight = image.naturalHeight * scale;
  ctx.drawImage(
    image,
    -imageWidth / 2,
    -innerHeight / 2 - (config.frame === "polaroid" ? frame : 0) + (innerHeight - imageHeight) / 2,
    imageWidth,
    imageHeight,
  );
  ctx.restore();

  if (config.timestamp) {
    ctx.save();
    ctx.font = "600 12px ui-sans-serif, sans-serif";
    ctx.fillStyle = "#7d6b5d";
    ctx.textAlign = "center";
    ctx.fillText("MEMORY " + String(photoIndex + 1).padStart(2, "0"), x + width / 2, y + height - 9, width * 0.8);
    ctx.restore();
  }
}

export function drawVideoCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const sourceWidth = video.videoWidth;
  const sourceHeight = video.videoHeight;
  if (!sourceWidth || !sourceHeight || width <= 0 || height <= 0) {
    throw new Error("The camera dimensions are unavailable.");
  }

  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  ctx.drawImage(
    video,
    (sourceWidth - cropWidth) / 2,
    (sourceHeight - cropHeight) / 2,
    cropWidth,
    cropHeight,
    x,
    y,
    width,
    height,
  );
}

export function startCanvasRenderer(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  getPhotos: () => CapturedPhoto[],
  config: PhotoboothConfig,
  onFrame: () => void
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering is not supported.");

  const imageCache = new Map<string, HTMLImageElement>();
  let frameId = 0;

  const render = () => {
    const width = canvas.width;
    const height = canvas.height;
    const photos = getPhotos();
    const elapsedTime = performance.now();
    ctx.fillStyle = "#2d2b27";
    ctx.fillRect(0, 0, width, height);

    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      ctx.save();
      if (config.mirror) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      drawVideoCover(ctx, video, 0, 0, width, height);
      ctx.restore();
    }

    const visible = config.behavior === "remain"
      ? photos
      : config.behavior === "disappear"
        ? photos.filter((photo) => (elapsedTime - photo.captureTime) / 1000 < config.displayDuration)
        : photos;

    const photoWidth = Math.min(width * config.photoSize / 100, 300);
    const photoHeight = photoWidth * 0.78;
    visible.forEach((photo, index) => {
      let image = imageCache.get(photo.id);
      if (!image) {
        image = new Image();
        image.src = photo.dataUrl;
        imageCache.set(photo.id, image);
      }
      if (!image.complete) return;

      let x = 0, y = 0;
      if (config.layout === "strip") {
        x = width - photoWidth - 24;
        y = 24 + index * (photoHeight + 12);
      } else if (config.layout === "grid") {
        const cols = 2;
        x = 24 + (index % cols) * (photoWidth + 12);
        y = 24 + Math.floor(index / cols) * (photoHeight + 12);
      } else if (config.layout === "contact") {
        const cols = 3;
        x = 18 + (index % cols) * (photoWidth + 8);
        y = 18 + Math.floor(index / cols) * (photoHeight + 8);
      } else if (config.layout === "custom") {
        x = width * config.customX / 100;
        y = height * config.customY / 100;
      } else {
        const positions = [
          [width - photoWidth - 28, 28],
          [28, height - photoHeight - 28],
          [width * 0.34, 34],
          [width * 0.58, height - photoHeight - 34],
        ];
        [x, y] = positions[index % positions.length];
      }

      if (config.animation === "pop") {
        const age = (elapsedTime - photo.captureTime) / 1000;
        const scale = Math.min(1, age / Math.max(config.animationDuration / 1000, 0.1));
        ctx.save();
        ctx.translate(x + photoWidth / 2, y + photoHeight / 2);
        ctx.scale(scale, scale);
        ctx.translate(-(x + photoWidth / 2), -(y + photoHeight / 2));
        drawPhoto(ctx, image, x, y, photoWidth, photoHeight, config, index);
        ctx.restore();
      } else {
        drawPhoto(ctx, image, x, y, photoWidth, photoHeight, config, index);
      }
    });

    onFrame();
    frameId = requestAnimationFrame(render);
  };
  render();

  return () => cancelAnimationFrame(frameId);
};
