const BASE_TILE_SIZE = 96;
const MAX_PIXEL_DENSITY = 3;

export interface GrainTile {
  readonly url: string;
  readonly size: number;
  readonly pixelSize: number;
}

const tileCache = new WeakMap<Document, GrainTile | null>();

function resolveDocument(targetDocument?: Document): Document | null {
  if (targetDocument) return targetDocument;
  if (typeof document === "undefined") return null;
  return document;
}

function createPngUrl(canvas: HTMLCanvasElement): string | null {
  try {
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

function buildGrainTile(targetDocument: Document): GrainTile | null {
  const density = Math.min(
    MAX_PIXEL_DENSITY,
    Math.max(1, targetDocument.defaultView?.devicePixelRatio || 1),
  );
  const pixelSize = Math.round(BASE_TILE_SIZE * density);
  const canvas = targetDocument.createElement("canvas");
  canvas.width = pixelSize;
  canvas.height = pixelSize;

  const context = canvas.getContext("2d");
  if (!context) return null;

  const image = context.createImageData(pixelSize, pixelSize);
  const pixels = image.data;
  for (let index = 0; index < pixels.length; index += 4) {
    const isLight = Math.random() < 0.5;
    const value = isLight ? 255 : 0;
    pixels[index] = value;
    pixels[index + 1] = value;
    pixels[index + 2] = value;
    pixels[index + 3] = Math.round(Math.random() * (isLight ? 16 : 22));
  }

  context.putImageData(image, 0, 0);
  const url = createPngUrl(canvas);
  if (!url) return null;

  return Object.freeze({
    url,
    size: pixelSize / density,
    pixelSize,
  });
}

export function createGrainTile(targetDocument?: Document): GrainTile | null {
  const resolvedDocument = resolveDocument(targetDocument);
  if (!resolvedDocument) return null;

  if (tileCache.has(resolvedDocument)) {
    return tileCache.get(resolvedDocument) ?? null;
  }

  const tile = buildGrainTile(resolvedDocument);
  tileCache.set(resolvedDocument, tile);
  return tile;
}
