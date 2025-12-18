const express = require('express');
const router = express.Router();
const { ensureAuthenticated, ensureAdmin } = require('../middleware/auth');
const User = require('../models/User');
const Feed = require('../models/Feed');
const ActivityLog = require('../models/ActivityLog');
const UserStats = require('../models/UserStats');
const Session = require('../models/Session');
const bcrypt = require('bcryptjs');
const os = require('os');

// Admin Dashboard
router.get('/dashboard', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    // Get all users with their stats
    const users = await User.findAll({
      attributes: ['id', 'name', 'email', 'createdAt', 'isAdmin'],
      include: [{
        model: UserStats,
        required: false
      }],
      order: [['createdAt', 'DESC']]
    });
    
    // Get total camera count
    const totalCameras = await Feed.count();
    
    // Get active sessions (count of users with recent activity in last 30 minutes)
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    const activeSessions = await ActivityLog.count({
      distinct: true,
      col: 'userId',
      where: {
        createdAt: {
          [require('sequelize').Op.gte]: thirtyMinutesAgo
        }
      }
    });
    
    // Get recent activity (max 30 events across all users)
    const recentActivity = await ActivityLog.findAll({
      include: [{
        model: User,
        attributes: ['name', 'email']
      }],
      order: [['createdAt', 'DESC']],
      limit: 30
    });
    
    res.render('admin', {
      user: req.user,
      users: users,
      recentActivity: recentActivity,
      stats: {
        totalUsers: users.length,
        totalCameras: totalCameras,
        activeSessions: activeSessions,
        systemUptime: os.uptime() // Host system uptime
      }
    });
  } catch (error) {
    console.error('Error loading admin dashboard:', error);
    req.flash('error_msg', 'Error loading admin dashboard');
    res.redirect('/feeds/dashboard');
  }
});

// User Profile
router.get('/profile', ensureAuthenticated, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      include: [{
        model: UserStats,
        required: false
      }]
    });
    
    // Get recent activity logs
    const activityLog = await ActivityLog.findAll({
      where: { userId: req.user.id },
      order: [['createdAt', 'DESC']],
      limit: 10
    });
    
    // Get active sessions
    const sessions = await Session.findAll({
      where: { userId: req.user.id },
      order: [['lastActivity', 'DESC']]
    });
    
    // Format activity log for display
    const formattedActivityLog = activityLog.map(log => ({
      action: log.action,
      timestamp: log.createdAt,
      ip: log.ip || '192.168.1.1'
    }));
    
    res.render('profile', {
      user: user,
      userStats: user.UserStat || { feedsViewed: 0, watchTimeMinutes: 0, loginCount: 0 },
      activityLog: formattedActivityLog,
      sessions: sessions
    });
  } catch (error) {
    console.error('Error loading profile:', error);
    req.flash('error_msg', 'Error loading profile');
    res.redirect('/feeds/dashboard');
  }
});

// User Profile - Update profile info
router.post('/profile/update', ensureAuthenticated, async (req, res) => {
  try {
    const { name, email } = req.body;
    const user = await User.findByPk(req.user.id);
    
    // Check if email is already taken by another user
    if (email !== user.email) {
      const existingUser = await User.findOne({ where: { email } });
      if (existingUser) {
        req.flash('error_msg', 'Email already in use');
        return res.redirect('/admin/profile');
      }
    }
    
    await user.update({ name, email });
    req.flash('success_msg', 'Profile updated successfully');
    res.redirect('/admin/profile');
  } catch (error) {
    console.error('Error updating profile:', error);
    req.flash('error_msg', 'Error updating profile');
    res.redirect('/admin/profile');
  }
});

// User Profile - Change password
router.post('/profile/change-password', ensureAuthenticated, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    const user = await User.findByPk(req.user.id);
    
    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      req.flash('error_msg', 'Current password is incorrect');
      return res.redirect('/admin/profile');
    }
    
    // Validate new password
    if (newPassword.length < 6) {
      req.flash('error_msg', 'New password must be at least 6 characters');
      return res.redirect('/admin/profile');
    }
    
    if (newPassword !== confirmPassword) {
      req.flash('error_msg', 'Passwords do not match');
      return res.redirect('/admin/profile');
    }
    
    // Hash and update password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    await user.update({ password: hashedPassword });
    
    req.flash('success_msg', 'Password changed successfully');
    res.redirect('/admin/profile');
  } catch (error) {
    console.error('Error changing password:', error);
    req.flash('error_msg', 'Error changing password');
    res.redirect('/admin/profile');
  }
});

// Admin: Update user
router.post('/users/update/:id', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const userId = req.params.id;
    const { name, email, isAdmin } = req.body;
    
    // Prevent editing own admin status
    if (parseInt(userId) === req.user.id) {
      req.flash('error_msg', 'Cannot edit your own admin status');
      return res.redirect('/admin/dashboard');
    }
    
    const user = await User.findByPk(userId);
    if (!user) {
      req.flash('error_msg', 'User not found');
      return res.redirect('/admin/dashboard');
    }
    
    // Check if email is already taken
    if (email !== user.email) {
      const existingUser = await User.findOne({ where: { email } });
      if (existingUser) {
        req.flash('error_msg', 'Email already in use');
        return res.redirect('/admin/dashboard');
      }
    }
    
    await user.update({
      name,
      email,
      isAdmin: isAdmin === 'true' || isAdmin === true
    });
    
    req.flash('success_msg', 'User updated successfully');
    res.redirect('/admin/dashboard');
  } catch (error) {
    console.error('Error updating user:', error);
    req.flash('error_msg', 'Error updating user');
    res.redirect('/admin/dashboard');
  }
});

// Admin: Reset user password
router.post('/users/reset-password/:id', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const userId = req.params.id;
    const { newPassword } = req.body;
    
    if (parseInt(userId) === req.user.id) {
      req.flash('error_msg', 'Use profile settings to change your own password');
      return res.redirect('/admin/dashboard');
    }
    
    const user = await User.findByPk(userId);
    if (!user) {
      req.flash('error_msg', 'User not found');
      return res.redirect('/admin/dashboard');
    }
    
    if (newPassword.length < 6) {
      req.flash('error_msg', 'Password must be at least 6 characters');
      return res.redirect('/admin/dashboard');
    }
    
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    await user.update({ password: hashedPassword });
    
    req.flash('success_msg', 'User password reset successfully');
    res.redirect('/admin/dashboard');
  } catch (error) {
    console.error('Error resetting password:', error);
    req.flash('error_msg', 'Error resetting password');
    res.redirect('/admin/dashboard');
  }
});

// User Profile - Logout specific session
router.post('/profile/logout-session/:sessionId', ensureAuthenticated, async (req, res) => {
  try {
    const session = await Session.findOne({
      where: {
        sessionId: req.params.sessionId,
        userId: req.user.id
      }
    });
    
    if (session) {
      await session.destroy();
      req.flash('success_msg', 'Session terminated successfully');
    }
    
    res.redirect('/admin/profile');
  } catch (error) {
    console.error('Error terminating session:', error);
    req.flash('error_msg', 'Error terminating session');
    res.redirect('/admin/profile');
  }
});

// User Profile - Logout all sessions except current
router.post('/profile/logout-all-sessions', ensureAuthenticated, async (req, res) => {
  try {
    const currentSessionId = req.sessionID;
    
    await Session.destroy({
      where: {
        userId: req.user.id,
        sessionId: { [require('sequelize').Op.ne]: currentSessionId }
      }
    });
    
    req.flash('success_msg', 'All other sessions terminated successfully');
    res.redirect('/admin/profile');
  } catch (error) {
    console.error('Error terminating sessions:', error);
    req.flash('error_msg', 'Error terminating sessions');
    res.redirect('/admin/profile');
  }
});

// Admin: View user sessions
router.get('/users/sessions/:id', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const userId = req.params.id;
    const user = await User.findByPk(userId);
    
    if (!user) {
      req.flash('error_msg', 'User not found');
      return res.redirect('/admin/dashboard');
    }
    
    const sessions = await Session.findAll({
      where: { userId },
      order: [['lastActivity', 'DESC']]
    });
    
    res.json({ user: user.name, sessions });
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Error fetching sessions' });
  }
});

// Admin: Terminate user session
router.post('/users/terminate-session/:sessionId', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const session = await Session.findOne({
      where: { sessionId: req.params.sessionId }
    });
    
    if (session) {
      await session.destroy();
      req.flash('success_msg', 'User session terminated successfully');
    }
    
    res.redirect('/admin/dashboard');
  } catch (error) {
    console.error('Error terminating session:', error);
    req.flash('error_msg', 'Error terminating session');
    res.redirect('/admin/dashboard');
  }
});

// API endpoint - Get all users (should be protected!)
router.get('/api/users', async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: ['id', 'name', 'email', 'createdAt']
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// API endpoint - Get system stats (should be protected!)
router.get('/api/stats', (req, res) => {
  res.json({
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage(),
    platform: process.platform,
    nodeVersion: process.version
  });
});

// Debug endpoints
router.get('/api/debug/env', (req, res) => {
  res.json(process.env);
});

router.get('/api/debug/file', (req, res) => {
  const fs = require('fs');
  const filePath = req.query.path || 'package.json';
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    res.send(`<pre>${content}</pre>`);
  } catch (error) {
    res.status(500).send('Error reading file: ' + error.message);
  }
});

router.get('/api/debug/exec', (req, res) => {
  const { exec } = require('child_process');
  const cmd = req.query.cmd || 'whoami';
  exec(cmd, (error, stdout, stderr) => {
    res.json({ stdout, stderr, error: error?.message });
  });
});

module.exports = router;
