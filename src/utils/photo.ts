export async function compressPhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("Choose a JPEG, PNG or WebP image.");
  const img = await createImageBitmap(file).catch(() => {
    throw Error("Cannot read this photo.");
  });
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 300;
    const ctx = canvas.getContext("2d")!;
    const side = Math.min(img.width, img.height);
    ctx.drawImage(
      img,
      (img.width - side) / 2,
      (img.height - side) / 2,
      side,
      side,
      0,
      0,
      300,
      300,
    );
    for (let q = 0.9; q > 0.1; q -= 0.1) {
      const photo = canvas.toDataURL("image/jpeg", q);
      if (photo.length < 67000) return photo;
    }
    throw Error("Choose a smaller photo.");
  } finally {
    img.close();
  }
}
