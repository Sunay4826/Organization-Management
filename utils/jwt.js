const jwt = require('jsonwebtoken');

const generateToken = (userId, organizationId = null, organizationName = null) => {
  const payload = { userId };
  
  if (organizationId) {
    payload.organizationId = organizationId;
  }
  
  if (organizationName) {
    payload.organizationName = organizationName;
  }
  
  return jwt.sign(
    payload,
    process.env.JWT_SECRET || 'your-secret-key-change-this-in-production',
    { expiresIn: '7d' }
  );
};

module.exports = { generateToken };

