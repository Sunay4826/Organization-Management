const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI , {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('Database connection error:', error.message);
    process.exit(1);
  }
};

// Function to get organization-specific connection
const getOrgConnection = async (orgCollectionName) => {
  try {
    const db = mongoose.connection.db;
    return db.collection(orgCollectionName);
  } catch (error) {
    console.error('Error getting organization collection:', error.message);
    throw error;
  }
};

module.exports = { connectDB, getOrgConnection };

