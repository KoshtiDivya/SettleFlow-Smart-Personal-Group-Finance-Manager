import mongoose from 'mongoose';

/**
 * Connect to MongoDB Atlas using Mongoose.
 * Reads MONGODB_URI (or fallback MONGO_URI) from environment variables.
 * Ensures the target database is set to 'settleflow'.
 */
const connectDB = async () => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!uri) {
    const errorMsg =
      'MONGODB_URI (or MONGO_URI) is not defined in environment variables.';
    console.error(`❌ MongoDB Configuration Error: ${errorMsg}`);
    throw new Error(errorMsg);
  }

  // Ensure database name 'settleflow' is specified if URI ends with '/' or has no path
  let formattedUri = uri.trim();
  if (formattedUri.endsWith('/')) {
    formattedUri = `${formattedUri}settleflow?retryWrites=true&w=majority`;
  } else if (!/\.mongodb\.net\/[a-zA-Z0-9_-]+/.test(formattedUri)) {
    // Has query params but no db name
    if (formattedUri.includes('?')) {
      formattedUri = formattedUri.replace('.mongodb.net/?', '.mongodb.net/settleflow?');
    } else {
      formattedUri = `${formattedUri}/settleflow`;
    }
  }

  try {
    const conn = await mongoose.connect(formattedUri, {
      autoIndex: true,
      serverSelectionTimeoutMS: 20000,
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host} [db: ${conn.connection.name}]`);
    return conn;
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    throw error;
  }
};

export default connectDB;
