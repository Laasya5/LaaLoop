import { FriendsLayout, FriendsParticipant, FriendsPhoto } from "./types";
import { drawDecorations, getPhotoFilterCss } from "../photo-export";
import { PhotoDecoration, PhotoFilter } from "../types";

export interface CollaborativeLayoutOptions {
  background: string;
  border: string;
  photoFilter: PhotoFilter;
  decoration: PhotoDecoration;
  layout: FriendsLayout;
  sessionName: string;
  title?: string;
  captions?: Record<string, string>;
}

export const pairedCaptionKey = (photoIndex: number) => `pair:${photoIndex}`;
export const photoCaptionKey = (photoId: string) => `photo:${photoId}`;

function readableTextColor(background: string) {
  return ["#292923", "#171717"].includes(background.toLowerCase()) ? "#fffdf7" : "#554638";
}

interface ParticipantPhotoGroup {
  participant: FriendsParticipant;
  photos: FriendsPhoto[];
}

interface PhotoPlacement {
  photo: FriendsPhoto;
  participantName: string;
  column: number;
  row: number;
}

interface RenderPlacement extends PhotoPlacement {
  image: HTMLImageElement;
}

interface PairedPhotoSlot {
  participantName: string;
  image?: HTMLImageElement;
}

async function loadImage(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function drawContained(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  photoFilter: PhotoFilter,
) {
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  ctx.save();
  ctx.filter = getPhotoFilterCss(photoFilter);
  ctx.drawImage(
    image,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
  ctx.restore();
}

function drawCompositionHeader(
  ctx: CanvasRenderingContext2D,
  width: number,
  options: CollaborativeLayoutOptions,
  logo: HTMLImageElement,
) {
  const logoWidth = 120;
  const logoHeight = logoWidth * (logo.naturalHeight / logo.naturalWidth);
  ctx.drawImage(logo, (width - logoWidth) / 2, 4, logoWidth, logoHeight);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = options.background.toLowerCase() === "#292923" ? "#d2c8b9" : "#77624e";
  ctx.font = "600 13px Arial, sans-serif";
  ctx.fillText("FRIENDS PHOTOBOOTH", width / 2, 96);
  const title = options.title ?? options.sessionName;
  if (title) {
    ctx.fillStyle = options.background.toLowerCase() === "#292923" ? "#fffdf7" : "#26231f";
    ctx.font = `600 ${Math.min(42, Math.max(26, Math.round(width / 48)))}px Georgia, serif`;
    ctx.fillText(title, width / 2, 132, Math.max(1, width - 48));
  }
}

function drawPolaroid(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  caption: string,
  paperColor: string,
  rotation = 0,
  photoFilter: PhotoFilter = "color",
) {
  const safeInset = rotation
    ? Math.ceil(Math.max(width, height) * Math.sin(Math.abs(rotation)) / 2) + 2
    : 0;
  const cardX = x + safeInset;
  const cardY = y + safeInset;
  const cardWidth = width - safeInset * 2;
  const cardHeight = height - safeInset * 2;
  const edge = Math.max(14, Math.min(24, Math.round(cardWidth * 0.035)));
  const captionHeight = Math.max(66, Math.round(cardWidth * 0.15));
  const imageHeight = cardHeight - edge * 2 - captionHeight;
  if (imageHeight < 40) throw new Error("The photo tiles are too small to frame.");

  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate(rotation);
  ctx.translate(-(x + width / 2), -(y + height / 2));
  ctx.shadowColor = "rgba(42, 31, 22, .22)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 7;
  ctx.fillStyle = paperColor;
  ctx.fillRect(cardX, cardY, cardWidth, cardHeight);
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(90, 72, 53, .13)";
  ctx.lineWidth = 1;
  ctx.strokeRect(cardX + 0.5, cardY + 0.5, cardWidth - 1, cardHeight - 1);
  drawContained(ctx, image, cardX + edge, cardY + edge, cardWidth - edge * 2, imageHeight, photoFilter);
  ctx.fillStyle = readableTextColor(paperColor);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `italic 500 ${Math.max(17, Math.min(26, Math.round(cardWidth * 0.04)))}px Georgia, serif`;
  ctx.fillText(caption, cardX + cardWidth / 2, cardY + edge + imageHeight + captionHeight / 2, cardWidth - edge * 2);
  ctx.restore();
}

function drawPairedPolaroid(
  ctx: CanvasRenderingContext2D,
  slots: PairedPhotoSlot[],
  x: number,
  y: number,
  width: number,
  height: number,
  caption: string,
  paperColor: string,
  orientation: "side-by-side" | "top-bottom",
  photoFilter: PhotoFilter,
) {
  const edge = 20;
  const captionHeight = 86;
  const gutter = 0;
  const photoX = x + edge;
  const photoY = y + edge;
  const photoWidth = width - edge * 2;
  const photoHeight = height - edge * 2 - captionHeight;

  ctx.save();
  ctx.shadowColor = "rgba(42, 31, 22, .22)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 7;
  ctx.fillStyle = paperColor;
  ctx.fillRect(x, y, width, height);
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(90, 72, 53, .16)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);

  slots.forEach((slot, index) => {
    const sideBySide = orientation === "side-by-side";
    const sectionWidth = sideBySide
      ? (photoWidth - gutter * (slots.length - 1)) / slots.length
      : photoWidth;
    const sectionHeight = sideBySide
      ? photoHeight
      : (photoHeight - gutter * (slots.length - 1)) / slots.length;
    const sectionX = sideBySide
      ? photoX + index * (sectionWidth + gutter)
      : photoX;
    const sectionY = sideBySide
      ? photoY
      : photoY + index * (sectionHeight + gutter);

    ctx.fillStyle = "#e8e1d5";
    ctx.fillRect(sectionX, sectionY, sectionWidth, sectionHeight);
    if (slot.image) {
      drawContained(ctx, slot.image, sectionX, sectionY, sectionWidth, sectionHeight, photoFilter);
    } else {
      ctx.fillStyle = "#665b4d";
      ctx.font = "500 18px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${slot.participantName} photo unavailable`, sectionX + sectionWidth / 2, sectionY + sectionHeight / 2, sectionWidth - 20);
    }
  });

  ctx.fillStyle = readableTextColor(paperColor);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `italic 500 ${Math.max(17, Math.min(26, Math.round(width * 0.04)))}px Georgia, serif`;
  ctx.fillText(caption, x + width / 2, y + height - captionHeight / 2, width - edge * 2);
  ctx.restore();
}

function orderedParticipants(photos: FriendsPhoto[], participants: FriendsParticipant[]): ParticipantPhotoGroup[] {
  return [...participants].sort((a, b) => a.participant_order - b.participant_order)
    .map((participant) => ({
      participant,
      photos: photos.filter((photo) => photo.participant_id === participant.id)
        .sort((a, b) => a.photo_index - b.photo_index),
    }));
}

function arrangePhotos(
  layout: FriendsLayout,
  groups: ParticipantPhotoGroup[],
): { placements: PhotoPlacement[]; columns: number } {
  const placements: PhotoPlacement[] = [];
  const maxPhotosPerParticipant = Math.max(...groups.map((group) => group.photos.length), 0);

  const alternating: PhotoPlacement[] = [];
  for (let photoIndex = 0; photoIndex < maxPhotosPerParticipant; photoIndex += 1) {
    groups.forEach((group) => {
      const photo = group.photos[photoIndex];
      if (photo) alternating.push({
        photo,
        participantName: group.participant.display_name,
        column: 0,
        row: 0,
      });
    });
  }

  if (layout === "grid") {
    const allPhotos = groups.flatMap((group) => group.photos.map((photo) => ({
      photo,
      participantName: group.participant.display_name,
    })));
    const columns = Math.min(2, allPhotos.length);
    allPhotos.forEach((item, index) => {
      placements.push({
        ...item,
        column: index % columns,
        row: Math.floor(index / columns),
      });
    });
    return { placements, columns: Math.max(1, columns) };
  }

  const columns = layout === "scrapbook" ? Math.min(3, alternating.length) : Math.min(2, alternating.length);
  alternating.forEach((item, index) => {
    placements.push({
      ...item,
      column: index % Math.max(1, columns),
      row: Math.floor(index / Math.max(1, columns)),
    });
  });
  return { placements, columns: Math.max(1, columns) };
}

async function makePairedStrip(
  groups: ParticipantPhotoGroup[],
  imageByPhotoId: Map<string, HTMLImageElement>,
  logo: HTMLImageElement,
  options: CollaborativeLayoutOptions,
  mimeType: "image/jpeg" | "image/png",
) {
  if (groups.length < 2) {
    throw new Error("Paired strip layouts need at least two participants.");
  }

  const photoIndexes = [...new Set(groups.flatMap((group) =>
    group.photos.map((photo) => photo.photo_index),
  ))].sort((a, b) => a - b);
  if (!photoIndexes.length) throw new Error("No matching participant photos are available.");

  const frames = photoIndexes.map((photoIndex) => ({
    photoIndex,
    slots: groups.map((group) => {
      const photo = group.photos.find((item) => item.photo_index === photoIndex);
      return {
        participantName: group.participant.display_name,
        image: photo ? imageByPhotoId.get(photo.id) : undefined,
      };
    }),
  }));
  const vertical = options.layout === "side-by-side";
  const orientation = vertical ? "side-by-side" : "top-bottom";
  const outerMargin = 36;
  const headerHeight = 160;
  const footerHeight = 72;
  const gap = 16;
  const edge = 20;
  const captionHeight = 86;
  const imageGutter = 0;
  const cardWidth = vertical ? Math.max(900, groups.length * 280 + 40) : 460;
  const imageWidth = vertical
    ? (cardWidth - edge * 2 - imageGutter * (groups.length - 1)) / groups.length
    : cardWidth - edge * 2;
  const maxPanelHeight = Math.max(220, ...frames.flatMap((frame) =>
    frame.slots.map((slot) => slot.image
      ? imageWidth / (slot.image.naturalWidth / slot.image.naturalHeight)
      : 260),
  ));
  const panelHeight = Math.max(220, Math.min(480, Math.ceil(maxPanelHeight)));
  const imageHeight = vertical
    ? panelHeight
    : panelHeight * groups.length + imageGutter * Math.max(0, groups.length - 1);
  const cardHeight = edge * 2 + imageHeight + captionHeight;
  const width = vertical
    ? cardWidth + outerMargin * 2
    : frames.length * cardWidth + Math.max(0, frames.length - 1) * gap + outerMargin * 2;
  const height = vertical
    ? headerHeight + frames.length * cardHeight + Math.max(0, frames.length - 1) * gap + footerHeight + outerMargin
    : headerHeight + cardHeight + footerHeight + outerMargin;
  const maxCanvasDimension = 30000;
  if (width > maxCanvasDimension || height > maxCanvasDimension) {
    throw new Error("This paired strip is too large to render as one image.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering is unavailable.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = options.background;
  ctx.fillRect(0, 0, width, height);

  drawDecorations(ctx, width, height, options.decoration);
  drawCompositionHeader(ctx, width, options, logo);

  frames.forEach((frame, frameIndex) => {
    const x = vertical
      ? outerMargin
      : outerMargin + frameIndex * (cardWidth + gap);
    const y = vertical
      ? headerHeight + frameIndex * (cardHeight + gap)
      : headerHeight;
    const defaultCaption = `${groups.map((group) => group.participant.display_name).join(" + ")}  |  ${String(frame.photoIndex).padStart(2, "0")}`;
    const caption = options.captions?.[pairedCaptionKey(frame.photoIndex)] ?? defaultCaption;
    drawPairedPolaroid(
      ctx,
      frame.slots,
      x,
      y,
      cardWidth,
      cardHeight,
      caption,
      options.border || "#fffdf7",
      orientation,
      options.photoFilter,
    );
  });

  ctx.fillStyle = readableTextColor(options.background);
  ctx.font = "500 15px Arial, sans-serif";
  ctx.fillText(
    groups.map((group) => group.participant.display_name).join("  ·  "),
    width / 2,
    height - footerHeight / 2,
    Math.max(1, width - 32),
  );

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("The paired strip could not be exported.")),
      mimeType,
      mimeType === "image/jpeg" ? 0.94 : undefined,
    );
  });
}

export async function makeCollaborativeLayout(
  photos: FriendsPhoto[],
  participants: FriendsParticipant[],
  options: CollaborativeLayoutOptions,
  mimeType: "image/jpeg" | "image/png" = "image/jpeg",
): Promise<Blob> {
  if (!photos.length) throw new Error("No photographs are available yet.");
  if (photos.some((photo) => !photo.download_url)) {
    throw new Error("A photograph URL is unavailable. Refresh the session and try again.");
  }

  const groups = orderedParticipants(photos, participants);
  const imageByPhotoId = new Map<string, HTMLImageElement>();
  const [loaded, logo] = await Promise.all([
    Promise.all(photos.map(async (photo) => {
      const image = await loadImage(photo.download_url!);
      imageByPhotoId.set(photo.id, image);
      return image;
    })),
    loadImage("/laaloop-logo.png"),
  ]);
  if (options.layout === "side-by-side" || options.layout === "horizontal-strip") {
    try {
      return await makePairedStrip(groups, imageByPhotoId, logo, options, mimeType);
    } finally {
      loaded.forEach((image) => {
        image.src = "";
      });
      logo.src = "";
    }
  }

  const arranged = arrangePhotos(options.layout, groups);
  const placements: RenderPlacement[] = arranged.placements.map((placement) => {
    const image = imageByPhotoId.get(placement.photo.id);
    if (!image) throw new Error("A photo could not be prepared for the layout.");
    return { ...placement, image };
  });

  const headerHeight = 160;
  const footerHeight = 72;
  const outerMargin = 36;
  const gap = options.layout === "scrapbook" ? 24 : 12;
  const rowCount = placements.reduce((count, item) => Math.max(count, item.row + 1), 0);
  const maxColumnCount = arranged.columns;
  const columnWidth = Math.min(680, Math.max(320, Math.floor(7200 / maxColumnCount)));
  const columnWidths = Array.from({ length: arranged.columns }, () => columnWidth);
  const contentWidth = columnWidths.reduce((sum, width) => sum + width, 0)
    + gap * Math.max(0, arranged.columns - 1);
  const rowHeights = Array.from({ length: rowCount }, (_, row) => {
    const rowPlacements = placements.filter((item) => item.row === row);
    const maxImageHeight = Math.max(...rowPlacements.map((item) =>
      columnWidth / (item.image.naturalWidth / item.image.naturalHeight)), 260);
    const imageSlotHeight = Math.max(260, Math.min(900, Math.ceil(maxImageHeight)));
    const captionHeight = Math.max(66, Math.round(columnWidth * 0.15));
    return imageSlotHeight + captionHeight + Math.max(28, Math.round(columnWidth * 0.07));
  });

  const contentHeight = rowHeights.reduce((sum, height) => sum + height, 0)
    + gap * Math.max(0, rowCount - 1);
  const width = Math.max(1, contentWidth + outerMargin * 2);
  const height = headerHeight + contentHeight + footerHeight + outerMargin;
  const maxCanvasDimension = 30000;
  if (width > maxCanvasDimension || height > maxCanvasDimension) {
    throw new Error("This photo set is too large to render in one image. Try fewer photos per participant.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering is unavailable.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = options.background;
  ctx.fillRect(0, 0, width, height);

  drawDecorations(ctx, width, height, options.decoration);
  drawCompositionHeader(ctx, width, options, logo);

  const columnOffset = new Map<number, number>();
  let xOffset = outerMargin;
  for (let column = 0; column < arranged.columns; column += 1) {
    columnOffset.set(column, xOffset);
    xOffset += columnWidths[column] + gap;
  }
  const rowOffset = new Map<number, number>();
  let yOffset = headerHeight;
  rowHeights.forEach((rowHeight, row) => {
    rowOffset.set(row, yOffset);
    yOffset += rowHeight + gap;
  });

  placements.forEach(({ photo, participantName, image, column, row }) => {
    const x = columnOffset.get(column) ?? outerMargin;
    const y = rowOffset.get(row) ?? headerHeight;
    const tileWidth = columnWidth;
    const tileHeight = rowHeights[row];
    const scrapbookAngles = [-0.035, 0.028, -0.02, 0.04];
    const rotation = options.layout === "scrapbook"
      ? scrapbookAngles[(photo.photo_index + row + column) % scrapbookAngles.length]
      : 0;
    const defaultCaption = `${participantName}  |  ${String(photo.photo_index).padStart(2, "0")}`;
    const caption = options.captions?.[photoCaptionKey(photo.id)] ?? defaultCaption;
    drawPolaroid(
      ctx,
      image,
      x,
      y,
      tileWidth,
      tileHeight,
      caption,
      options.border || "#fffdf7",
      rotation,
      options.photoFilter,
    );
  });

  ctx.fillStyle = readableTextColor(options.background);
  ctx.font = "500 15px Arial, sans-serif";
  ctx.fillText(
    groups.map((group) => group.participant.display_name).join("  ·  "),
    width / 2,
    height - footerHeight / 2,
    Math.max(1, width - 32),
  );

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("The composition could not be exported.")),
      mimeType,
      mimeType === "image/jpeg" ? 0.94 : undefined,
    );
  }).finally(() => {
    loaded.forEach((image) => {
      image.src = "";
    });
    logo.src = "";
  });
}
