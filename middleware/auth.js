module.exports = {
  ensureAuthenticated: function(req, res, next) {
    if (req.isAuthenticated()) {
      return next();
    }
    req.flash('error_msg', 'Please log in to view that resource');
    res.redirect('/users/login');
  },
  forwardAuthenticated: function(req, res, next) {
    if (!req.isAuthenticated()) {
      return next();
    }
    res.redirect('/feeds/dashboard');   
  },
  ensureAdmin: function(req, res, next) {
    if (req.isAuthenticated() && req.user && req.user.isAdmin) {
      return next();
    }
    req.flash('error_msg', 'Access denied. Admin privileges required.');
    res.redirect('/feeds/dashboard');
  }
};
