/**
 * Format asset URLs (uploads, avatars, attachments)
 */
export const getAssetUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) {
        return url;
    }
    const uploadBase = import.meta.env.VITE_UPLOAD_URL
        ? import.meta.env.VITE_UPLOAD_URL.replace(/\/uploads\/?$/, '')
        : '';
    const cleanPath = url.startsWith('/') ? url : `/${url}`;
    return uploadBase ? `${uploadBase}${cleanPath}` : cleanPath;
};
