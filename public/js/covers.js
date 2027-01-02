// 표지는 내용으로 이름을 붙여 따로 둡니다. 같은 그림은 한 번만 저장되고, 백업할 때도 새 그림만 올라갑니다.
export const isCover = s => typeof s === 'string' && s.length <= 3e6 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(s);
export const coverKey = async data => 'c' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data))).slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
export async function shrink(file) {
  if (!/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(file.type) || file.size > 3e7) throw new Error('image');
  const b = await createImageBitmap(file), k = Math.min(1, 560 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); b.close();
  return c.toDataURL('image/jpeg', .82);
}
