import { svgToImageBlob } from '../../../src/features';

test('exports requested PNG blob and revokes object URLs', async () => {
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(),
  });
  const revoke = vi
    .spyOn(URL, 'revokeObjectURL')
    .mockImplementation(() => undefined);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
    (callback, type) => {
      callback(new Blob(['image'], { type: String(type) }));
    },
  );
  const OriginalImage = globalThis.Image;
  class FakeImage {
    onload: (() => void) | null = null;
    set src(_value: string) {
      queueMicrotask(() => this.onload?.());
    }
  }
  globalThis.Image = FakeImage as unknown as typeof Image;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 800 800');
  const control = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  control.setAttribute('data-editor-layer', '');
  svg.append(control);
  const blob = await svgToImageBlob(svg, { format: 'png', download: false });
  expect(blob.type).toBe('image/png');
  expect(revoke).toHaveBeenCalledWith('blob:test');
  globalThis.Image = OriginalImage;
});
