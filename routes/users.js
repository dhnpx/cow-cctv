const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const passport = require('passport');
const { forwardAuthenticated } = require('../middleware/auth');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const UserStats = require('../models/UserStats');
const { Op } = require('sequelize');

// Login Page
router.get('/login', forwardAuthenticated, (req, res) => res.render('login'));

// Register Page
router.get('/register', forwardAuthenticated, (req, res) => res.render('register'));

// Register
router.post('/register', async (req, res) => {
  const { name, email, password, password2 } = req.body;
  let errors = [];

  if (!name || !email || !password || !password2) {
    errors.push({ msg: 'Please enter all fields' });
  }

  if (password != password2) {
    errors.push({ msg: 'Passwords do not match' });
  }

  if (password.length < 6) {
    errors.push({ msg: 'Password must be at least 6 characters' });
  }

  if (errors.length > 0) {
    return res.render('register', {
      errors,
      name,
      email,
      password,
      password2
    });
  }

  try {
    // Check if user exists
    const user = await User.findOne({ where: { email } });
    
    if (user) {
      errors.push({ msg: 'Email already exists' });
      return res.render('register', {
        errors,
        name,
        email,
        password,
        password2
      });
    }

    // Create new user - password will be hashed by the model's beforeCreate hook
    await User.create({
      name,
      email,
      password
    });

    req.flash(
      'success_msg',
      'You are now registered and can log in'
    );
    return res.redirect('/users/login');
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Error registering user');
    return res.redirect('/users/register');
  }
});

// Login
router.post('/login', (req, res, next) => {
  passport.authenticate('local', async (err, user, info) => {
    if (err) {
      return next(err);
    }
    if (!user) {
      req.flash('error', info.message || 'Login failed');
      return res.redirect('/users/login');
    }
    
    req.logIn(user, async (err) => {
      if (err) {
        return next(err);
      }
      
      try {
        // Log the login activity
        await ActivityLog.create({
          userId: user.id,
          action: 'Logged in',
          ip: req.ip || req.connection.remoteAddress,
          userAgent: req.get('user-agent')
        });
        
        // Update user stats
        const [stats, created] = await UserStats.findOrCreate({
          where: { userId: user.id },
          defaults: {
            userId: user.id,
            loginCount: 1,
            lastLoginAt: new Date()
          }
        });
        
        if (!created) {
          await stats.update({
            loginCount: stats.loginCount + 1,
            lastLoginAt: new Date()
          });
        }
      } catch (error) {
        console.error('Error logging activity:', error);
      }
      
      return res.redirect('/feeds/dashboard');
    });
  })(req, res, next);
});

// Logout
router.get('/logout', (req, res) => {
  req.logout();
  req.flash('success_msg', 'You are logged out');
  res.redirect('/users/login');
});

module.exports = router;
