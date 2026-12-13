
import sharp from "sharp";

export async function createTestImage(
  options: {
    width?: number;
    height?: number;
    blurred?: boolean;
    blank?: boolean;
    dark?: boolean;
  } = {}
) {
  const width = options.width ?? 800;
  const height = options.height ?? 1000;

  const background = options.dark
    ? "#181818"
    : "#ffffff";

  const foreground = options.dark
    ? "#303030"
    : "#111111";

  const lines: string[] = [];

  if (!options.blank) {
    for (let y = 30; y < height - 20; y += 22) {
      lines.push(
        `<rect x="20" y="${y}" ` +
        `width="${Math.max(1, width - 40)}" ` +
        `height="4" fill="${foreground}"/>`
      );

      for (
        let x = 30;
        x < width - 20;
        x += 28
      ) {
        lines.push(
          `<rect x="${x}" y="${y + 7}" ` +
          `width="12" height="8" ` +
          `fill="${foreground}"/>`
        );
      }
    }
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg"
         width="${width}"
         height="${height}">
      <rect width="100%" height="100%"
            fill="${background}"/>
      ${lines.join("")}
    </svg>
  `;

  let image = sharp(Buffer.from(svg));

  if (options.blurred) {
    image = image.blur(8);
  }

  return image.png().toBuffer();
}
