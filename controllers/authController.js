const User = require('../models/User');
const Organization = require('../models/Organization');
const { generateToken } = require('../utils/jwt');

// POST /admin/login
const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase().trim() });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if user is an admin
    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    // Validate password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Get organization details
    const organization = await Organization.findOne({ 
      organization_name: user.organization_name 
    });

    if (!organization) {
      return res.status(404).json({
        success: false,
        message: 'Organization not found for this user'
      });
    }

    // Generate JWT token with admin identification and organization identifier
    const token = generateToken(
      user._id,
      organization._id,
      organization.organization_name
    );

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token: token,
        admin: {
          id: user._id,
          email: user.email,
          role: user.role
        },
        organization: {
          id: organization._id,
          name: organization.organization_name,
          collection_name: organization.collection_name
        }
      }
    });
  } catch (error) {
    console.error('Error during admin login:', error);
    res.status(500).json({
      success: false,
      message: 'Error during login',
      error: error.message
    });
  }
};

module.exports = {
  adminLogin
};

