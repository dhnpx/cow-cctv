const express = require('express');
const router = express.Router();
const { ensureAuthenticated, ensureAdmin } = require('../middleware/auth');
const Feed = require('../models/Feed');
const ActivityLog = require('../models/ActivityLog');
const UserStats = require('../models/UserStats');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../public/images/uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'camera-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'image/gif') {
      cb(null, true);
    } else {
      cb(new Error('Only GIF files are allowed!'), false);
    }
  },
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

// Helper function to log activity
const logActivity = async (userId, action, details = null, req = null) => {
  try {
    await ActivityLog.create({
      userId,
      action,
      details,
      ip: req ? (req.ip || req.connection.remoteAddress) : null,
      userAgent: req ? req.get('user-agent') : null
    });
  } catch (error) {
    console.error('Error logging activity:', error);
  }
};

// Helper function to update user stats
const updateUserStats = async (userId, updates) => {
  try {
    const [stats, created] = await UserStats.findOrCreate({
      where: { userId },
      defaults: { userId, ...updates }
    });
    
    if (!created) {
      await stats.update(updates);
    }
  } catch (error) {
    console.error('Error updating user stats:', error);
  }
};

// Dashboard
router.get('/dashboard', ensureAuthenticated, async (req, res) => {
  try {
    const feeds = await Feed.findAll({
      order: [['name', 'ASC']]
    });
    
    // Log activity
    await logActivity(req.user.id, 'Viewed Dashboard', null, req);
    
    res.render('dashboard', {
      user: req.user,
      feeds: feeds
    });
  } catch (error) {
    console.error('Error loading dashboard:', error);
    req.flash('error_msg', 'Error loading feeds');
    res.redirect('/');
  }
});

// View single feed
router.get('/view/:id', ensureAuthenticated, async (req, res) => {
  try {
    const feed = await Feed.findByPk(req.params.id);
    
    if (!feed) {
      req.flash('error_msg', 'Feed not found');
      return res.redirect('/feeds/dashboard');
    }
    
    // Log activity
    await logActivity(req.user.id, `Viewed ${feed.name}`, `Feed ID: ${feed.id}`, req);
    
    // Update user stats
    const stats = await UserStats.findOne({ where: { userId: req.user.id } });
    if (stats) {
      await stats.increment('feedsViewed');
    } else {
      await UserStats.create({ userId: req.user.id, feedsViewed: 1 });
    }
    
    res.render('feed', {
      user: req.user,
      feed: feed
    });
  } catch (error) {
    console.error('Error loading feed:', error);
    req.flash('error_msg', 'Error loading feed');
    res.redirect('/feeds/dashboard');
  }
});

// Admin: Toggle camera on/off
router.post('/toggle/:id', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const feed = await Feed.findByPk(req.params.id);
    if (!feed) {
      req.flash('error_msg', 'Camera not found');
      return res.redirect('/feeds/dashboard');
    }
    
    await feed.update({ isActive: !feed.isActive });
    await logActivity(req.user.id, `Toggled camera ${feed.name}`, `Set to ${feed.isActive ? 'active' : 'inactive'}`, req);
    
    req.flash('success_msg', `Camera ${feed.isActive ? 'activated' : 'deactivated'}`);
    res.redirect('/feeds/dashboard');
  } catch (error) {
    console.error('Error toggling camera:', error);
    req.flash('error_msg', 'Error updating camera status');
    res.redirect('/feeds/dashboard');
  }
});

// Admin: Update camera
router.post('/update/:id', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const feed = await Feed.findByPk(req.params.id);
    if (!feed) {
      req.flash('error_msg', 'Camera not found');
      return res.redirect('/feeds/dashboard');
    }
    
    const { name, location } = req.body;
    await feed.update({ name, location });
    await logActivity(req.user.id, `Updated camera ${feed.name}`, `ID: ${feed.id}`, req);
    
    req.flash('success_msg', 'Camera updated successfully');
    res.redirect('/feeds/dashboard');
  } catch (error) {
    console.error('Error updating camera:', error);
    req.flash('error_msg', 'Error updating camera');
    res.redirect('/feeds/dashboard');
  }
});

// Admin: Add new camera
router.post('/add', ensureAuthenticated, ensureAdmin, upload.single('gifFile'), async (req, res) => {
  try {
    const { name, location } = req.body;
    
    if (!name || !location) {
      req.flash('error_msg', 'Please provide camera name and location');
      return res.redirect('/feeds/dashboard');
    }
    
    let imageUrl = '/images/cow-barn.gif'; // default
    if (req.file) {
      imageUrl = '/images/uploads/' + req.file.filename;
    }
    
    const feed = await Feed.create({
      name,
      location,
      url: imageUrl,
      type: 'image',
      status: 'online',
      isActive: true
    });
    
    await logActivity(req.user.id, `Added new camera ${name}`, `ID: ${feed.id}`, req);
    req.flash('success_msg', 'Camera added successfully');
    res.redirect('/feeds/dashboard');
  } catch (error) {
    console.error('Error adding camera:', error);
    req.flash('error_msg', 'Error adding camera');
    res.redirect('/feeds/dashboard');
  }
});

// Admin: Delete camera
router.post('/delete/:id', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const feed = await Feed.findByPk(req.params.id);
    if (!feed) {
      req.flash('error_msg', 'Camera not found');
      return res.redirect('/feeds/dashboard');
    }
    
    const feedName = feed.name;
    await feed.destroy();
    await logActivity(req.user.id, `Deleted camera ${feedName}`, `ID: ${req.params.id}`, req);
    
    req.flash('success_msg', 'Camera deleted successfully');
    res.redirect('/feeds/dashboard');
  } catch (error) {
    console.error('Error deleting camera:', error);
    req.flash('error_msg', 'Error deleting camera');
    res.redirect('/feeds/dashboard');
  }
});

module.exports = router;
