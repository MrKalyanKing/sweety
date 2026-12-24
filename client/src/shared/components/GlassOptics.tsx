import { useEffect, useState } from 'react';

/**
 * Static displacement field for the bevel of a rounded capsule. Uses
 * Snell's law (air -> glass, n=1.5) to compute the lateral bending
 * direction. SVG filter support on CSS backdrops is browser-dependent;
 * the base glass material remains visible regardless.
 *
 * This is not the Liquid Rust WebGPU renderer: the field is sampled in
 * normalized coordinates, does not model spectral dispersion or a live
 * glass-on-glass scene, and is generated only once (no animation loop).
 */
function createBevelMap(): string {
  const width = 192,
    height = 96;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return '';
  const map = context.createImageData(width, height);
  const halfWidth = width / 2,
    halfHeight = height / 2,
    radius = halfHeight;
  const bevel = 15,
    ior = 1.5;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - halfWidth,
        py = y + 0.5 - halfHeight;
      const axis = Math.max(-(halfWidth - radius), Math.min(halfWidth - radius, px));
      const dx = px - axis,
        dy = py,
        length = Math.hypot(dx, dy);
      const depth = radius - length;
      let bend = 0;
      if (depth >= 0 && depth < bevel && length > 0) {
        // Rounded bevel normal steepens toward the edge.
        const position = 1 - depth / bevel;
        const incidence = Math.asin(Math.min(0.96, position));
        const transmitted = Math.asin(Math.sin(incidence) / ior);
        bend = Math.tan(incidence - transmitted) * 0.8;
      }
      const i = (y * width + x) * 4;
      const nx = length ? dx / length : 0,
        ny = length ? dy / length : 0;
      map.data[i] = Math.round(128 - 127 * nx * bend);
      map.data[i + 1] = Math.round(128 - 127 * ny * bend);
      map.data[i + 2] = 128;
      map.data[i + 3] = 255;
    }
  context.putImageData(map, 0, 0);
  return canvas.toDataURL('image/png');
}
export function GlassOptics() {
  const [map, setMap] = useState('');
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
    setMap(createBevelMap());
  }, []);
  if (!map) return null;
  return (
    <svg
      className="glass-optics"
      aria-hidden="true"
      width="0"
      height="0"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <filter
          id="sweety-bevel"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          filterUnits="objectBoundingBox"
          primitiveUnits="objectBoundingBox"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={map}
            x={0}
            y={0}
            width={1}
            height={1}
            preserveAspectRatio="none"
            result="bevelMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="bevelMap"
            scale={0.075}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
