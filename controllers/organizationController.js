const Organization = require('../models/Organization');
const User = require('../models/User');
const mongoose = require('mongoose');
const { generateToken } = require('../utils/jwt');
const { getOrgConnection } = require('../config/database');

// Helper function to create collection name
const createCollectionName = (orgName) => {
  return `org_${orgName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
};

// Helper function to create organization collection schema
const createOrgCollectionSchema = (collectionName) => {
  const schema = new mongoose.Schema({}, { strict: false, timestamps: true });
  return mongoose.model(collectionName, schema, collectionName);
};

// POST /org/create
const createOrganization = async (req, res) => {
  try {
    const { organization_name, email, password } = req.body;

    // Validation
    if (!organization_name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'organization_name, email, and password are required'
      });
    }

    // Normalize organization name
    const normalizedOrgName = organization_name.toLowerCase().trim();

    // Check if organization already exists
    const existingOrg = await Organization.findOne({ 
      organization_name: normalizedOrgName 
    });

    if (existingOrg) {
      return res.status(409).json({
        success: false,
        message: 'Organization name already exists'
      });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Email already registered'
      });
    }

    // Create collection name
    const collectionName = createCollectionName(normalizedOrgName);

    // Create admin user
    const adminUser = new User({
      email: email.toLowerCase().trim(),
      password: password,
      organization_name: normalizedOrgName,
      role: 'admin'
    });
    await adminUser.save();

    // Create organization in Master Database
    const organization = new Organization({
      organization_name: normalizedOrgName,
      collection_name: collectionName,
      admin_user_id: adminUser._id
    });
    await organization.save();

    // Dynamically create organization collection
    const OrgCollection = createOrgCollectionSchema(collectionName);
    
    // Initialize with a welcome document (optional)
    const welcomeDoc = new OrgCollection({
      message: 'Organization collection initialized',
      created_by: adminUser._id.toString()
    });
    await welcomeDoc.save();

    // Generate JWT token for the admin user with organization info
    const token = generateToken(adminUser._id, organization._id, organization.organization_name);

    res.status(201).json({
      success: true,
      message: 'Organization created successfully',
      data: {
        organization: {
          organization_name: organization.organization_name,
          collection_name: organization.collection_name,
          created_at: organization.created_at
        },
        admin: {
          email: adminUser.email,
          role: adminUser.role
        },
        token: token
      }
    });
  } catch (error) {
    console.error('Error creating organization:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating organization',
      error: error.message
    });
  }
};

// GET /org/get
const getOrganization = async (req, res) => {
  try {
    const { organization_name } = req.query;

    if (!organization_name) {
      return res.status(400).json({
        success: false,
        message: 'organization_name is required as query parameter'
      });
    }

    const normalizedOrgName = organization_name.toLowerCase().trim();

    const organization = await Organization.findOne({ 
      organization_name: normalizedOrgName 
    }).populate('admin_user_id', 'email role');

    if (!organization) {
      return res.status(404).json({
        success: false,
        message: 'Organization not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        organization_name: organization.organization_name,
        collection_name: organization.collection_name,
        admin: {
          email: organization.admin_user_id.email,
          role: organization.admin_user_id.role
        },
        created_at: organization.created_at,
        updated_at: organization.updated_at
      }
    });
  } catch (error) {
    console.error('Error fetching organization:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching organization',
      error: error.message
    });
  }
};

// PUT /org/update
const updateOrganization = async (req, res) => {
  try {
    const { organization_name, new_organization_name, email, password } = req.body;

    if (!organization_name) {
      return res.status(400).json({
        success: false,
        message: 'organization_name is required to identify the organization to update'
      });
    }

    const normalizedOrgName = organization_name.toLowerCase().trim();

    // Find existing organization
    const existingOrg = await Organization.findOne({ 
      organization_name: normalizedOrgName 
    }).populate('admin_user_id');

    if (!existingOrg) {
      return res.status(404).json({
        success: false,
        message: 'Organization not found'
      });
    }

    let newOrgName = normalizedOrgName;
    let needsCollectionMigration = false;

    // Handle organization name change
    if (new_organization_name) {
      const normalizedNewOrgName = new_organization_name.toLowerCase().trim();
      
      // Validate new organization name doesn't already exist
      if (normalizedNewOrgName !== normalizedOrgName) {
        const nameExists = await Organization.findOne({ 
          organization_name: normalizedNewOrgName 
        });
        
        if (nameExists) {
          return res.status(409).json({
            success: false,
            message: 'New organization name already exists'
          });
        }

        newOrgName = normalizedNewOrgName;
        needsCollectionMigration = true;
      }
    }

    // Check if new email is provided and if it's already taken
    if (email) {
      const emailLower = email.toLowerCase().trim();
      const emailExists = await User.findOne({ 
        email: emailLower,
        _id: { $ne: existingOrg.admin_user_id._id }
      });
      
      if (emailExists) {
        return res.status(409).json({
          success: false,
          message: 'Email already registered to another user'
        });
      }
    }

    // Handle collection migration if organization name changed
    if (needsCollectionMigration) {
      const db = mongoose.connection.db;
      const oldCollectionName = existingOrg.collection_name;
      const newCollectionName = createCollectionName(newOrgName);

      // Check if old collection exists
      const oldCollectionExists = await db.listCollections({ name: oldCollectionName }).toArray();
      
      if (oldCollectionExists.length > 0) {
        // Get all documents from old collection
        const oldCollection = db.collection(oldCollectionName);
        const documents = await oldCollection.find({}).toArray();

        // Create new collection and insert documents
        if (documents.length > 0) {
          const newCollection = db.collection(newCollectionName);
          await newCollection.insertMany(documents);
          console.log(`Migrated ${documents.length} documents from ${oldCollectionName} to ${newCollectionName}`);
        }

        // Drop old collection
        await db.collection(oldCollectionName).drop();
        console.log(`Dropped old collection: ${oldCollectionName}`);
      }

      // Update organization name and collection name
      existingOrg.organization_name = newOrgName;
      existingOrg.collection_name = newCollectionName;

      // Update all users' organization_name
      await User.updateMany(
        { organization_name: normalizedOrgName },
        { $set: { organization_name: newOrgName } }
      );
    }

    // Update admin user if email or password provided
    if (email || password) {
      if (email) {
        existingOrg.admin_user_id.email = email.toLowerCase().trim();
      }
      if (password) {
        existingOrg.admin_user_id.password = password; // Will be hashed by pre-save hook
      }
      await existingOrg.admin_user_id.save();
    }

    // Update organization metadata
    existingOrg.updated_at = Date.now();
    await existingOrg.save();

    res.status(200).json({
      success: true,
      message: 'Organization updated successfully',
      data: {
        organization_name: existingOrg.organization_name,
        collection_name: existingOrg.collection_name,
        admin: {
          email: existingOrg.admin_user_id.email,
          role: existingOrg.admin_user_id.role
        },
        updated_at: existingOrg.updated_at,
        migrated: needsCollectionMigration
      }
    });
  } catch (error) {
    console.error('Error updating organization:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating organization',
      error: error.message
    });
  }
};

// DELETE /org/delete
const deleteOrganization = async (req, res) => {
  try {
    const { organization_name } = req.body;

    if (!organization_name) {
      return res.status(400).json({
        success: false,
        message: 'organization_name is required'
      });
    }

    const normalizedOrgName = organization_name.toLowerCase().trim();

    // Verify the authenticated user belongs to this organization
    if (req.organization_name !== normalizedOrgName) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own organization'
      });
    }

    // Find organization
    const organization = await Organization.findOne({ 
      organization_name: normalizedOrgName 
    });

    if (!organization) {
      return res.status(404).json({
        success: false,
        message: 'Organization not found'
      });
    }

    // Get the organization collection
    const db = mongoose.connection.db;
    const collectionName = organization.collection_name;

    // Check if collection exists and drop it
    const collections = await db.listCollections({ name: collectionName }).toArray();
    if (collections.length > 0) {
      await db.collection(collectionName).drop();
      console.log(`Dropped collection: ${collectionName}`);
    }

    // Delete all users associated with this organization
    await User.deleteMany({ organization_name: normalizedOrgName });

    // Delete organization from Master Database
    await Organization.findByIdAndDelete(organization._id);

    res.status(200).json({
      success: true,
      message: 'Organization and all associated data deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting organization:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting organization',
      error: error.message
    });
  }
};

module.exports = {
  createOrganization,
  getOrganization,
  updateOrganization,
  deleteOrganization
};

