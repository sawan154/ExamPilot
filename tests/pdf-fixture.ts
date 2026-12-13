
export function createTestPdf(
  pageTexts: string[]
): Uint8Array {
  if (pageTexts.length === 0) {
    throw new Error(
      "At least one page is required."
    );
  }

  const objects: string[] = [];

  const pageIds = pageTexts.map(
    (_, index) => 4 + index * 2
  );

  objects.push(
    "<< /Type /Catalog /Pages 2 0 R >>"
  );

  objects.push(
    "<< /Type /Pages " +
    `/Count ${pageTexts.length} ` +
    `/Kids [${pageIds.map(
      id => `${id} 0 R`
    ).join(" ")}] >>`
  );

  objects.push(
    "<< /Type /Font /Subtype /Type1 " +
    "/BaseFont /Helvetica >>"
  );

  for (
    let index = 0;
    index < pageTexts.length;
    index++
  ) {
    const pageId = pageIds[index];
    const contentId = pageId + 1;

    const escaped = pageTexts[index]
      .replaceAll("\\", "\\\\")
      .replaceAll("(", "\\(")
      .replaceAll(")", "\\)");

    const content =
      "BT /F1 12 Tf 50 750 Td " +
      `(${escaped}) Tj ET`;

    objects.push(
      "<< /Type /Page /Parent 2 0 R " +
      "/MediaBox [0 0 595 842] " +
      "/Resources << /Font " +
      "<< /F1 3 0 R >> >> " +
      `/Contents ${contentId} 0 R >>`
    );

    objects.push(
      `<< /Length ${Buffer.byteLength(
        content,
        "utf8"
      )} >>\nstream\n` +
      `${content}\nendstream`
    );
  }

  let pdf = "%PDF-1.4\n";

  const offsets: number[] = [0];

  for (
    let index = 0;
    index < objects.length;
    index++
  ) {
    offsets.push(
      Buffer.byteLength(pdf, "utf8")
    );

    pdf +=
      `${index + 1} 0 obj\n` +
      `${objects[index]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(
    pdf,
    "utf8"
  );

  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";

  for (const offset of offsets.slice(1)) {
    pdf +=
      `${String(offset).padStart(10, "0")} ` +
      "00000 n \n";
  }

  pdf +=
    "trailer\n" +
    `<< /Size ${objects.length + 1} ` +
    "/Root 1 0 R >>\n" +
    `startxref\n${xrefOffset}\n%%EOF\n`;

  return new TextEncoder().encode(pdf);
}
