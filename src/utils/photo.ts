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
export async function compressLogo(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("Choose a JPEG, PNG or WebP logo.");
  const image = await createImageBitmap(file).catch(() => {
    throw Error("Unreadable image.");
  });
  try {
    const canvas = document.createElement("canvas");
    for (const size of [192, 144, 96, 64]) {
      const scale = Math.min(1, size / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas
        .getContext("2d")!
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      const logo = canvas.toDataURL("image/webp", 0.78);
      if (logo.length < 12500) return logo;
    }
    throw Error("Choose a simpler logo.");
  } finally {
    image.close();
  }
}
