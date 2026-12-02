import { API_BASE_URL } from '../api/axiosClient';

/**
 * Checks whether a receipt/proof URL or filename points to a PDF document.
 */
export function isPdfUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return /\.pdf($|\?)/i.test(url.trim()) || url.startsWith('data:application/pdf');
}

/**
 * Returns a reliable viewable or downloadable URL for uploaded receipts and proofs.
 * Routes Cloudinary PDFs (and explicit downloads) through the SettleFlow backend proxy
 * so authenticated Cloudinary assets open inline without 401 ACL restrictions.
 */
export function getFileViewUrl(url, { download = false } = {}) {
  if (!url || typeof url !== 'string') return '';

  const trimmed = url.trim();

  // Local object previews (blob:) or inline data URLs
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  // Already routed through backend file viewer
  if (trimmed.includes('/api/files/view')) {
    return trimmed;
  }

  // Cloudinary assets: use backend authenticated viewer for PDFs or forced downloads
  if (trimmed.includes('res.cloudinary.com') && (isPdfUrl(trimmed) || download)) {
    const params = new URLSearchParams({ url: trimmed });
    if (download) params.set('download', '1');
    return `${API_BASE_URL}/files/view?${params.toString()}`;
  }

  return trimmed;
}
