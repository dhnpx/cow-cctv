require('dotenv').config();
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const flash = require('connect-flash');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
const { sequelize } = require('./config/database');
const app = express();

// Test DB connection
const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('Connection to SQLite has been established successfully.');
    
    // Sync all models
    await sequelize.sync();
    console.log('All models were synchronized successfully.');
  } catch (error) {
    console.error('Unable to connect to the database:', error);
  }
};

testConnection();

// Passport Config
require('./auth/passport')(passport);

// EJS
app.use(express.static(path.join(__dirname, 'public')));
// VULNERABILITY: Serve root directory for "debugging" - exposes database.sqlite
app.use('/', express.static(path.join(__dirname)));
app.use(expressLayouts);
app.set('view engine', 'ejs');
app.set('layout', 'layouts/main');

// Bodyparser
app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    secret: 'secret',
    resave: true,
    saveUninitialized: true,
    cookie: {
      maxAge: 365 * 24 * 60 * 60 * 1000,
      secure: false,
      httpOnly: false
    }
  })
);

// Passport middleware
app.use(passport.initialize());
app.use(passport.session());

// Connect flash
app.use(flash());

// Track active sessions
const Session = require('./models/Session');
app.use(async (req, res, next) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    try {
      const [session, created] = await Session.findOrCreate({
        where: { sessionId: req.sessionID },
        defaults: {
          userId: req.user.id,
          sessionId: req.sessionID,
          ip: req.ip || req.connection.remoteAddress,
          userAgent: req.get('user-agent'),
          lastActivity: new Date()
        }
      });
      
      if (!created) {
        await session.update({ lastActivity: new Date() });
      }
      
      // Pass sessionID to views
      res.locals.sessionID = req.sessionID;
    } catch (error) {
      console.error('Session tracking error:', error);
    }
  }
  next();
});

// Global variables
app.use(function(req, res, next) {
  res.locals.success_msg = req.flash('success_msg');
  res.locals.error_msg = req.flash('error_msg');
  res.locals.error = req.flash('error');
  next();
});

// Routes
app.use('/', require('./routes/index'));
app.use('/users', require('./routes/users'));
app.use('/feeds', require('./routes/feeds'));
app.use('/admin', require('./routes/admin'));

const PORT = process.env.PORT || 3000;

app.listen(PORT, console.log(`Server running on port ${PORT}`));
