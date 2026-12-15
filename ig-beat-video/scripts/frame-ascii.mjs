import { execFileSync } from "node:child_process";

const file = process.argv[2];
const times = (process.argv[3] ?? "1,4,7").split(",").map(Number);
const W = 54;
const H = 96;
const ramp = " .:-=+*#%@";

for (const t of times) {
  const raw = execFileSync(
    "ffmpeg",
    ["-v", "error", "-ss", String(t), "-i", file, "-frames:v", "1", "-vf", `scale=${W}:${H}`, "-f", "rawvideo", "-pix_fmt", "gray", "-"],
    { maxBuffer: 8 * 1024 * 1024 },
  );

  let out = `\n--- t=${t}s ---\n`;
  for (let y = 0; y < H; y++) {
    let line = "";
    for (let x = 0; x < W; x++) {
      const value = raw[y * W + x] / 255;
      line += ramp[Math.min(9, Math.floor(value * 10))];
    }
    out += line + "\n";
  }
  console.log(out);
}
