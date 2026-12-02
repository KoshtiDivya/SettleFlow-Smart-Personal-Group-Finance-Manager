import express from 'express';
import { Readable } from 'stream';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getSignedCloudinaryDownloadUrl } from '../services/cloudinaryService.js';

const router = express.Router();

const MIME_BY_EXT = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/**
 * View or download a Cloudinary-hosted SettleFlow receipt/proof file.
 * Streams authenticated Cloudinary media inline so PDFs render reliably
 * even when public PDF CDN delivery is restricted on free-tier Cloudinary accounts.
 * GET /api/files/view?url=<cloudinaryUrl>&download=<1|0>
 */
router.get(
  '/view',
  asyncHandler(async (req, res) => {
    const { url, download } = req.query;

    if (!url || typeof url !== 'string') {
      throw new ApiError(400, 'File URL query parameter is required.');
    }

    const isDownload = download === '1' || download === 'true';
    const { signedUrl, filename, extension } = getSignedCloudinaryDownloadUrl(url, {
      download: isDownload,
    });

    const upstream = await fetch(signedUrl);

    if (!upstream.ok || !upstream.body) {
      throw new ApiError(
        upstream.status === 404 ? 404 : 502,
        'Unable to retrieve attachment from media storage.'
      );
    }

    const upstreamType = upstream.headers.get('content-type');
    const contentType =
      (upstreamType && upstreamType !== 'application/octet-stream' ? upstreamType : null) ||
      MIME_BY_EXT[extension] ||
      'application/octet-stream';

    const safeFilename = filename.replace(/["\\\r\n]/g, '_');

    // Allow inline PDF rendering in <iframe> from SettleFlow frontend origins
    const allowedFrameAncestors = [
      "'self'",
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:3000',
      'https://settleflow-finance.netlify.app',
      'https://*.netlify.app',
      ...(process.env.FRONTEND_URL
        ? process.env.FRONTEND_URL.split(',').map((o) => o.trim().replace(/\/+$/, ''))
        : []),
    ]
      .filter(Boolean)
      .join(' ');

    res.removeHeader('X-Frame-Options');
    res.setHeader('Content-Security-Policy', `frame-ancestors ${allowedFrameAncestors}`);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${safeFilename}"`
    );

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }
    res.setHeader('Cache-Control', 'private, max-age=300');

    Readable.fromWeb(upstream.body).pipe(res);
  })
);

export default router;
