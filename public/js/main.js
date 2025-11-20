// Auto-hide flash messages after 5 seconds
document.addEventListener('DOMContentLoaded', function() {
  // Auto-hide flash messages after 5 seconds
  const flashMessages = document.querySelectorAll('.bg-red-100, .bg-green-100');
  flashMessages.forEach(message => {
    setTimeout(() => {
      message.style.transition = 'opacity 1s';
      message.style.opacity = '0';
      setTimeout(() => message.remove(), 1000);
    }, 5000);
  });

  // Auto-refresh the page every 5 minutes (300000 ms) for the feed view
  if (window.location.pathname.startsWith('/feeds/view/')) {
    setInterval(() => {
      window.location.reload();
    }, 300000);
  }
});
