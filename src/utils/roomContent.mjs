const maxPhotoLength = 180000;

export function isRoomPhoto(value) {
    return typeof value === 'string' && value.length <= maxPhotoLength
        && /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(value);
}

export const MAX_PHOTOS = 4;

export function validRoomPhotos(value) {
    if (!Array.isArray(value)) return isRoomPhoto(value);
    return value.length > 0 && value.length <= MAX_PHOTOS && Array.from(value).every(isRoomPhoto);
}

// Older records and single attachments use a single JPEG string.
export function roomPhotos(value) {
    if (!validRoomPhotos(value)) return [];
    return Array.isArray(value) ? value : [value];
}

export function splitLinks(text) {
    const parts = [];
    let offset = 0;
    for (const match of text.matchAll(/(?:https?:\/\/|\bwww\.)[^\s<>"'‘’“”]+/giu)) {
        let label = match[0].replace(/[.,!?;:。！？、，]+$/u, '');
        for (const [left, right] of [['(', ')'], ['[', ']'], ['{', '}']]) {
            if (label.endsWith(right) && label.split(right).length > label.split(left).length) {
                label = label.slice(0, -1);
            }
        }
        let url;
        try {
            url = new URL(/^www\./i.test(label) ? 'https://' + label : label);
        } catch {
            continue;
        }
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) continue;
        if (match.index > offset) parts.push({ text: text.slice(offset, match.index) });
        parts.push({ text: label, href: url.href });
        offset = match.index + label.length;
    }
    if (offset < text.length) parts.push({ text: text.slice(offset) });
    return parts;
}

export async function compressPhoto(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        throw new Error('JPG, PNG, WebP 사진을 선택해 주세요.');
    }
    if (file.size > 15 * 1024 * 1024) throw new Error('15MB 이하의 사진을 선택해 주세요.');

    const bitmap = await createImageBitmap(file);
    try {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        for (const size of [1440, 1080, 800, 600, 400]) {
            const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            context.fillStyle = 'white';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            const photo = canvas.toDataURL('image/jpeg', 0.8);
            if (isRoomPhoto(photo)) return photo;
        }
        throw new Error('더 작은 사진을 선택해 주세요.');
    } finally {
        bitmap.close();
    }
}
