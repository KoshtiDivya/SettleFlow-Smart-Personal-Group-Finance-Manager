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
