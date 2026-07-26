export type ImageExportFormat = 'png' | 'jpeg';

export interface ImageExportOptions {
  format: ImageExportFormat;
  background?: string | null;
  filename?: string;
  width?: number;
  height?: number;
  download?: boolean;
}

const REMOVED_SELECTORS = [
  '[data-editor-layer]',
  '[data-interaction-layer]',
  '[data-accessibility-only]',
  '[aria-hidden="true"][data-ui-only]',
].join(',');

export async function svgToImageBlob(
  svg: SVGSVGElement,
  options: ImageExportOptions,
): Promise<Blob> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone
    .querySelectorAll(REMOVED_SELECTORS)
    .forEach((element) => element.remove());
  const width =
    options.width ?? Math.max(1, Math.round(svg.viewBox.baseVal.width || 800));
  const height =
    options.height ??
    Math.max(1, Math.round(svg.viewBox.baseVal.height || 800));
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  if (options.background || options.format === 'jpeg') {
    const background = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'rect',
    );
    background.setAttribute('width', '100%');
    background.setAttribute('height', '100%');
    background.setAttribute('fill', options.background ?? '#ffffff');
    clone.prepend(background);
  }
  const source = new XMLSerializer().serializeToString(clone);
  const sourceUrl = URL.createObjectURL(
    new Blob([source], { type: 'image/svg+xml;charset=utf-8' }),
  );
  try {
    const image = await loadImage(sourceUrl);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context is unavailable.');
    context.drawImage(image, 0, 0, width, height);
    const mime = options.format === 'png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (value) =>
          value ? resolve(value) : reject(new Error('Image encoding failed.')),
        mime,
        0.92,
      );
    });
    if (options.download !== false)
      downloadBlob(blob, options.filename ?? `pose.${options.format}`);
    return blob;
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('SVG could not be rendered.'));
    image.src = url;
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}
