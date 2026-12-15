import { useEffect, useRef } from "react";

export function drawValley(canvas: HTMLCanvasElement, dark: boolean): void {
  if (canvas.offsetWidth <= 0 || canvas.offsetHeight <= 0) return;

  let context: CanvasRenderingContext2D | null = null;
  try {
    context = canvas.getContext("2d", { willReadFrequently: true });
  } catch {
    return;
  }
  if (!context) return;

  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(canvas.offsetWidth * density));
  canvas.height = Math.max(1, Math.round(canvas.offsetHeight * density));
  const height = 300;
  const width = Math.round((height * canvas.width) / canvas.height);
  if (!width || !Number.isFinite(width)) return;

  const scale = canvas.height / height;
  context.scale(scale, scale);

  let seed = 148;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = dark ? "#202f36" : "#faf4e5";
  const ink = dark ? "#081b23" : "#103933";
  const palette = dark
    ? ["#415761", "#3c5760", "#2d4952", "#233f48", "#1a353d", "#102c35", ink]
    : ["#ecd6ab", "#d7c79c", "#a1b6a1", "#6a9c8b", "#3b796f", "#24594f", ink];
  const center = Math.max(width * 0.8, width - 245);
  const span = Math.min(840, width * 0.72);
  const offset = (unit: number) => center + unit * span;

  const polygon = (color: string, ...points: number[]) => {
    context.fillStyle = color;
    context.beginPath();
    for (let index = 0; index < points.length; index += 2) {
      context.lineTo(points[index], points[index + 1]);
    }
    context.closePath();
    context.fill();
  };

  const line = (color: string, thickness: number, ...points: number[]) => {
    context.strokeStyle = color;
    context.lineWidth = thickness;
    context.beginPath();
    for (let index = 0; index < points.length; index += 2) {
      context.lineTo(points[index], points[index + 1]);
    }
    context.stroke();
  };

  const disk = (left: number, top: number, radius: number, color: string) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(left, top, radius, 0, Math.PI * 2);
    context.fill();
  };

  function pine(left: number, floor: number, size: number, color: string) {
    const top = floor - size;
    const spread = size * (0.08 + random() * 0.054);
    polygon(
      color,
      left,
      top,
      left - size * 0.011,
      floor,
      left + size * 0.012,
      floor
    );
    const tiers = size > 40 ? 28 : 8;
    for (let level = 1; level <= tiers; level += 1) {
      const ratio = level / tiers;
      const branch = top + ratio * size * 0.92;
      for (const direction of [-1, 1]) {
        const edge =
          spread * direction * (0.13 + ratio * 0.87) * (0.43 + random() * 0.68);
        polygon(
          color,
          left,
          branch - size * (0.1 + random() * 0.09),
          left + edge * 0.7,
          branch - size * 0.035,
          left + edge * 0.57,
          branch - size * 0.046,
          left + edge,
          branch,
          left + edge * 0.54,
          branch - size * 0.017,
          left + edge * 0.69,
          branch + size * 0.009,
          left - direction,
          branch - size * 0.018
        );
      }
    }
  }

  function ridge(color: string, points: number[], noise: number, trees = 0) {
    const profile = [offset(points[0]), points[1]];
    const trace = (
      start: number,
      top: number,
      end: number,
      bottom: number,
      variance: number
    ) => {
      if (end - start < 2) {
        profile.push(end, bottom);
        if (trees && random() > 0.38) {
          pine(end, bottom + 2, trees * (0.25 + random() ** 3), color);
        }
        return;
      }
      const middle = (start + end) / 2;
      const altitude = (top + bottom) / 2 + (random() - 0.5) * variance;
      trace(start, top, middle, altitude, variance * 0.68);
      trace(middle, altitude, end, bottom, variance * 0.68);
    };

    for (let index = 2; index < points.length; index += 2) {
      trace(
        offset(points[index - 2]),
        points[index - 1],
        offset(points[index]),
        points[index + 1],
        noise
      );
    }
    polygon(color, ...profile, width, height, profile[0], height);
  }

  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  const sunset = context.createLinearGradient(0, 0, 0, 218);
  sunset.addColorStop(0, dark ? "#172b3b" : "#f9eed7");
  sunset.addColorStop(1, dark ? "#617379" : "#ffe0ad");
  context.fillStyle = sunset;
  context.fillRect(0, 0, width, height);

  if (dark) {
    for (let count = 0; count < 87; count += 1) {
      disk(random() * width, random() * 137, random() * 0.95, "#fcf0c0");
    }
  }
  disk(offset(-0.155), 99, 60, dark ? "#ffe4a6" : "#ff925b");

  if (!dark) {
    for (const [position, top, length] of [
      [-0.5, 89, 161],
      [-0.25, 73, 114],
      [-0.26, 78, 73],
      [0.02, 40, 165],
      [0.11, 46, 138],
      [-0.32, 124, 156],
    ]) {
      const left = offset(position);
      polygon(
        "#fff8e6aa",
        left,
        top,
        left + length * 0.32,
        top - 4,
        left + length * 0.35,
        top - 3,
        left + length * 0.55,
        top - 8,
        left + length * 0.7,
        top - 4,
        left + length,
        top - 1
      );
    }
  }

  ridge(
    palette[0],
    [-0.88, 182, -0.59, 107, -0.48, 131, -0.36, 103, -0.23, 153, -0.056, 114, 0.08, 160, 0.24, 38, 0.54, 149],
    16
  );
  ridge(
    palette[1],
    [-0.86, 200, -0.52, 151, -0.41, 160, -0.255, 120, -0.13, 149, -0.065, 161, 0.06, 132, 0.23, 84, 0.55, 156],
    15
  );
  ridge(
    palette[2],
    [-0.88, 218, -0.54, 132, -0.4, 170, -0.25, 191, -0.12, 151, -0.078, 155, 0.16, 86, 0.27, 104, 0.55, 50],
    16
  );
  ridge(
    palette[3],
    [-0.88, 250, -0.6, 163, -0.38, 197, -0.26, 218, -0.17, 193, 0.058, 159, 0.25, 109, 0.55, 138],
    16,
    5
  );
  ridge(
    palette[4],
    [-0.9, 268, -0.54, 185, -0.455, 213, -0.28, 248, -0.162, 217, 0.12, 150, 0.33, 94, 0.55, 137],
    15,
    11
  );
  ridge(
    palette[5],
    [-0.89, 300, -0.46, 265, -0.37, 234, -0.19, 275, -0.04, 220, 0.2, 163, 0.44, 70, 0.55, 122],
    16,
    19
  );

  for (const [position, top, size] of [
    [-0.29, 62, 8],
    [-0.33, 51, 6],
    [-0.26, 44, 5],
    [-0.37, 75, 4],
    [-0.35, 81, 3.5],
  ]) {
    const left = offset(position);
    line(
      ink,
      size / 5,
      left - size,
      top - 3,
      left - size * 0.46,
      top - 2,
      left,
      top + 1,
      left + size * 0.36,
      top - 2,
      left + size,
      top - 5
    );
  }

  context.save();
  context.translate(center, 0);
  const ember = "#d65a33";
  const beam = dark ? "#101d26" : "#32372b";
  line(beam, 4, -18, 110, -28, 220);
  line(beam, 5, 15, 110, 23, 220);
  line(beam, 3, 2, 111, 2, 226);
  for (let tier = 0; tier < 3; tier += 1) {
    const top = tier * 30 + 117;
    const half = 18 + tier * 3;
    line(
      beam,
      2.4,
      -half,
      top,
      half - 1,
      top + 30,
      -half - 2,
      top + 30,
      half - 4,
      top
    );
  }
  line(beam, 1.8, 14, 64, 14, 24, 16, 24);
  line(beam, 1, 8, 29, 22, 29);
  polygon(ember, -26, 75, 23, 75, 23, 112, -26, 112);
  polygon("#9b3827", 5, 75, 23, 75, 23, 112, 5, 112);
  for (let col = 0; col < 6; col += 1) {
    const left = -24 + col * 8;
    polygon(
      dark ? "#ffcd74" : col < 4 ? "#ffe4ab" : beam,
      left,
      78,
      left + 6.6,
      78,
      left + 6.6,
      92,
      left,
      92
    );
  }
  polygon(beam, -36, 76, -5, 59, 34, 76);
  polygon(ember, -36, 74, -7, 57, 10, 57, 34, 74);
  polygon("#893222", 6, 74, 10, 57, 34, 74);
  line(beam, 5, -36, 112, 34, 112);
  line(beam, 2, -36, 97, 34, 97);
  for (let left = -35; left <= 34; left += 8.5) {
    line(beam, 1.35, left, 96, left, 112);
  }
  line(beam, 3.5, -28, 113, 26, 144, -31, 180, 14, 207);
  line(beam, 1.6, -28, 103, 26, 134, -31, 170, 14, 197);
  for (let step = 0; step <= 8; step += 1) {
    line(
      beam,
      1.2,
      -28 + step * 6.75,
      103 + step * 3.875,
      -28 + step * 6.75,
      113 + step * 3.875
    );
    line(
      beam,
      1.2,
      26 - step * 7,
      134 + step * 4.5,
      26 - step * 7,
      144 + step * 4.5
    );
  }
  context.restore();

  ridge(
    ink,
    [-0.85, 330, -0.5, 286, -0.35, 319, -0.23, 296, -0.125, 263, -0.085, 231, -0.04, 225, -0.025, 207, 0.02, 197, 0.13, 212, 0.27, 170, 0.55, 168],
    11,
    4
  );

  for (const [unit, floor, size] of [
    [-0.129, 268, 65],
    [-0.096, 251, 46],
    [-0.14, 275, 40],
    [-0.052, 229, 36],
    [0.052, 218, 70],
    [0.097, 216, 117],
    [0.112, 220, 82],
    [0.16, 212, 159],
    [0.19, 218, 135],
    [0.225, 208, 166],
    [0.244, 201, 125],
    [0.29, 195, 147],
    [0.33, 195, 154],
    [0.39, 198, 120],
    [0.44, 208, 186],
  ]) {
    pine(offset(unit), floor, size, ink);
  }

  for (let count = 0; count < 73; count += 1) {
    const unit = 0.045 + random() * 0.46;
    pine(offset(unit), 235 - 94 * unit, 32 + random() * (70 + 95 * unit), ink);
  }

  const fog = context.createLinearGradient(0, 0, width * 0.72, 0);
  fog.addColorStop(0, sky);
  fog.addColorStop(0.37, sky);
  fog.addColorStop(0.61, `${sky}eb`);
  fog.addColorStop(0.85, `${sky}50`);
  fog.addColorStop(1, `${sky}00`);
  context.fillStyle = fog;
  context.fillRect(0, 0, width, height);

  try {
    const print = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let index = 0; index < print.data.length; index += 4) {
      const grain = (random() - 0.5) * (dark ? 8 : 14);
      for (let channel = 0; channel < 3; channel += 1) {
        print.data[index + channel] += grain;
      }
    }
    context.putImageData(print, 0, 0);
  } catch {
    // Skip grain if canvas implementation does not support image data reads.
  }
}

export interface LandscapeProps {
  dark: boolean;
  className?: string;
}

export function Landscape({ dark, className }: LandscapeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const node = canvasRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    drawValley(node, dark);
    const observer = new ResizeObserver(() => drawValley(node, dark));
    observer.observe(node);
    return () => observer.disconnect();
  }, [dark]);

  return (
    <canvas
      ref={canvasRef}
      className={className ? `lab-valley ${className}` : "lab-valley"}
      aria-hidden="true"
      data-theme-mode={dark ? "dark" : "light"}
    />
  );
}
