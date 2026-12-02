import cloudinary, { configureCloudinary } from '../config/cloudinary.js';
import ApiError from '../utils/ApiError.js';

/**
 * Upload a memory buffer stream directly to Cloudinary
 * @param {Buffer} buffer - File buffer from multer memoryStorage
 * @param {string} folder - Target Cloudinary folder
 * @returns {Promise<string>} - Secure URL of the uploaded media
 */
export const uploadStreamToCloudinary = (buffer, folder = 'settleflow/avatars') => {
  return new Promise((resolve, reject) => {
    // Ensure credentials are loaded from environment
    configureCloudinary();

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      return reject(
        new ApiError(
          500,
          'Cloudinary is not configured properly. Missing CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET.'
        )
      );
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'auto',
      },
      (error, result) => {
        if (error) {
          return reject(new ApiError(500, `Cloudinary upload failed: ${error.message}`));
        }
        if (!result || !result.secure_url) {
          return reject(new ApiError(500, 'Cloudinary upload failed: No secure URL returned.'));
        }
        resolve(result.secure_url);
      }
    );

    uploadStream.end(buffer);
  });
};

/**
 * Parses a Cloudinary secure_url belonging to the configured cloud and generates
 * a short-lived authenticated download URL via Cloudinary API.
 * Solves Cloudinary free-tier 401 ACL restrictions on public PDF CDN delivery.
 */
export const getSignedCloudinaryDownloadUrl = (assetUrl, { download = false } = {}) => {
  configureCloudinary();

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError(500, 'Cloudinary credentials are not configured on the server.');
  }

  let parsed;
  try {
    parsed = new URL(assetUrl);
  } catch {
    throw new ApiError(400, 'Invalid file URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ApiError(400, 'Unsupported URL protocol.');
  }

  if (parsed.hostname !== 'res.cloudinary.com') {
    throw new ApiError(403, 'Only SettleFlow Cloudinary assets can be accessed through this endpoint.');
  }

  // Expected pathname: /<cloudName>/<resourceType>/<deliveryType>/[v<version>/]<publicId>[.<ext>]
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 4 || segments[0] !== cloudName) {
    throw new ApiError(403, 'Asset does not belong to the configured SettleFlow media storage.');
  }

  const resourceType = segments[1]; // 'image' | 'raw' | 'video'
  const deliveryType = segments[2]; // 'upload' | 'authenticated' | 'private'

  if (!['image', 'raw', 'video'].includes(resourceType)) {
    throw new ApiError(400, 'Unsupported Cloudinary resource type.');
  }

  let assetParts = segments.slice(3);
  if (/^v\d+$/.test(assetParts[0])) {
    assetParts = assetParts.slice(1);
  }

  if (assetParts.length === 0) {
    throw new ApiError(400, 'Missing public ID in file URL.');
  }

  const joinedPath = assetParts.join('/');
  if (!joinedPath.startsWith('settleflow/')) {
    throw new ApiError(403, 'Access restricted to SettleFlow uploaded files.');
  }

  const lastDotIdx = joinedPath.lastIndexOf('.');
  const extension = lastDotIdx !== -1 ? joinedPath.slice(lastDotIdx + 1).toLowerCase() : '';
  const filename = assetParts[assetParts.length - 1] || 'receipt';

  // For 'raw' resources, Cloudinary includes extension inside public_id and leaves format empty.
  // For 'image'/'video' resources (like PDFs uploaded with resource_type: 'auto'), public_id excludes extension.
  const publicId =
    resourceType === 'raw' || lastDotIdx === -1
      ? joinedPath
      : joinedPath.slice(0, lastDotIdx);
  const format = resourceType === 'raw' ? '' : extension;

  const signedUrl = cloudinary.utils.private_download_url(publicId, format, {
    resource_type: resourceType,
    type: deliveryType,
    attachment: Boolean(download),
  });

  return {
    signedUrl,
    filename,
    extension,
  };
};
