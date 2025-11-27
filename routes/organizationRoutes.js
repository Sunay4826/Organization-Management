const express = require('express');
const router = express.Router();
const {
  createOrganization,
  getOrganization,
  updateOrganization,
  deleteOrganization
} = require('../controllers/organizationController');
const { authenticate } = require('../middleware/auth');

// POST /org/create - Create organization (no auth required)
router.post('/create', createOrganization);

// GET /org/get - Get organization by name (no auth required for now, can be added if needed)
router.get('/get', getOrganization);

// PUT /org/update - Update organization (no auth required based on requirements, but can be added)
router.put('/update', updateOrganization);

// DELETE /org/delete - Delete organization (requires authentication)
router.delete('/delete', authenticate, deleteOrganization);

module.exports = router;

