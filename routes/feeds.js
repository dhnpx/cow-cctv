const express = require('express');
const router = express.Router();
const { ensureAuthenticated } = require('../middleware/auth');

// Sample CCTV feeds using local GIFs
const feeds = [
  {
    id: 1,
    name: 'Barn Camera 1',
    url: '/images/cow-barn.gif',
    location: 'North Barn',
    type: 'image'
  },
  {
    id: 2,
    name: 'Pasture Camera',
    url: '/images/cowpasture.gif',
    location: 'East Pasture',
    type: 'image'
  },
  {
    id: 3,
    name: 'Feeding Area',
    url: '/images/cows-grass.gif',
    location: 'Main Barn',
    type: 'image'
  }
];

// Dashboard
router.get('/dashboard', ensureAuthenticated, (req, res) =>
  res.render('dashboard', {
    user: req.user,
    feeds: feeds
  })
);

// View single feed
router.get('/view/:id', ensureAuthenticated, (req, res) => {
  const feed = feeds.find(f => f.id === parseInt(req.params.id));
  if (!feed) {
    req.flash('error_msg', 'Feed not found');
    return res.redirect('/feeds/dashboard');
  }
  res.render('feed', {
    user: req.user,
    feed: feed
  });
});

module.exports = router;
