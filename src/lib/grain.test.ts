import { describe, expect, it, vi } from "vitest";
import { createGrainTile } from "./grain";

interface FakeCanvas {
  width: number;
  height: number;
  getContext: ReturnType<typeof vi.fn>;
  toDataURL: ReturnType<typeof vi.fn>;
}

interface FakeDocument {
  readonly document: Document;
  readonly canvas: FakeCanvas;
  readonly context: {
    createImageData: ReturnType<typeof vi.fn>;
    putImageData: ReturnType<typeof vi.fn>;
  };
  readonly createElement: ReturnType<typeof vi.fn>;
}

function createFakeDocument(devicePixelRatio: number, hasContext = true): FakeDocument {
  const context = {
    createImageData: vi.fn((width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    })),
    putImageData: vi.fn(),
  };
  const canvas: FakeCanvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => (hasContext ? context : null)),
    toDataURL: vi.fn(() => "data:image/png;base64,grain"),
  };
  const createElement = vi.fn(() => canvas);
  const document = {
    defaultView: { devicePixelRatio },
    createElement,
  } as unknown as Document;

  return { document, canvas, context, createElement };
}

describe("createGrainTile", () => {
  it("creates a density-aware 96 CSS pixel tile", () => {
    const fake = createFakeDocument(2);

    const tile = createGrainTile(fake.document);

    expect(fake.createElement).toHaveBeenCalledOnce();
    expect(fake.canvas.width).toBe(192);
    expect(fake.canvas.height).toBe(192);
    expect(fake.context.createImageData).toHaveBeenCalledWith(192, 192);
    expect(fake.context.putImageData).toHaveBeenCalledOnce();
    expect(fake.canvas.toDataURL).toHaveBeenCalledWith("image/png");
    expect(tile).toEqual({
      url: "data:image/png;base64,grain",
      size: 96,
      pixelSize: 192,
    });
    expect(Object.isFrozen(tile)).toBe(true);
  });

  it("creates only one tile for repeated requests", () => {
    const fake = createFakeDocument(1);

    const firstTile = createGrainTile(fake.document);
    const secondTile = createGrainTile(fake.document);

    expect(firstTile).toBe(secondTile);
    expect(fake.createElement).toHaveBeenCalledOnce();
    expect(fake.context.putImageData).toHaveBeenCalledOnce();
  });

  it("returns null when a 2D canvas context is unavailable", () => {
    const fake = createFakeDocument(1, false);

    const tile = createGrainTile(fake.document);

    expect(tile).toBeNull();
    expect(fake.canvas.toDataURL).not.toHaveBeenCalled();
  });
});
