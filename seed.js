require('dotenv').config();
const { sequelize } = require('./config/database');
const User = require('./models/User');
const Feed = require('./models/Feed');
const ActivityLog = require('./models/ActivityLog');
const UserStats = require('./models/UserStats');
const Session = require('./models/Session');

const seedDatabase = async () => {
  try {
    console.log('🔄 Starting database seed...');
    
    // Sync all models (force: true will drop and recreate tables)
    await sequelize.sync({ force: true });
    console.log('✅ Database synchronized');
    
    // Create feeds
    const feeds = await Feed.bulkCreate([
      {
        name: 'Barn Camera 1',
        url: '/images/cow-barn.gif',
        location: 'North Barn',
        type: 'image',
        status: 'online',
        isActive: true,
        description: 'Main barn interior monitoring for cattle health and activity'
      },
      {
        name: 'Pasture Camera',
        url: '/images/cowpasture.gif',
        location: 'East Pasture',
        type: 'image',
        status: 'online',
        isActive: true,
        description: 'East pasture grazing area with full visibility'
      },
      {
        name: 'Feeding Area',
        url: '/images/cows-grass.gif',
        location: 'Main Barn',
        type: 'image',
        status: 'online',
        isActive: true,
        description: 'Main feeding station for cattle nutrition monitoring'
      }
    ]);
    console.log(`✅ Created ${feeds.length} camera feeds`);
    
    // Create a demo admin user
    const adminUser = await User.create({
      name: 'Admin User',
      email: 'admin@udderstrength.gym',
      password: 'cctv-admin',
      isAdmin: true
    });
    console.log('✅ Created admin user (admin@udderstrength.gym / cctv-admin)');
    
    // Create a demo regular user
    const regularUser = await User.create({
      name: 'Guest Viewer',
      email: 'viewer@udderstrength.gym',
      password: 'cctv-viewer',
      isAdmin: false
    });
    console.log('✅ Created guest user (viewer@udderstrength.gym / cctv-viewer)');
    
    // Create user stats for regular user
    await UserStats.create({
      userId: regularUser.id,
      feedsViewed: 15,
      watchTimeMinutes: 127,
      loginCount: 3,
      lastLoginAt: new Date()
    });
    console.log('✅ Created user stats');
    
    // Create sample activity logs
    const activities = [];
    const now = new Date();
    
    activities.push({
      userId: regularUser.id,
      action: 'Logged in',
      ip: '192.168.1.100',
      createdAt: new Date(now - 3600000) // 1 hour ago
    });
    
    activities.push({
      userId: regularUser.id,
      action: 'Viewed Barn Camera 1',
      details: 'Feed ID: 1',
      ip: '192.168.1.100',
      createdAt: new Date(now - 3300000) // 55 minutes ago
    });
    
    activities.push({
      userId: regularUser.id,
      action: 'Viewed Pasture Camera',
      details: 'Feed ID: 2',
      ip: '192.168.1.100',
      createdAt: new Date(now - 2700000) // 45 minutes ago
    });
    
    activities.push({
      userId: regularUser.id,
      action: 'Viewed Dashboard',
      ip: '192.168.1.100',
      createdAt: new Date(now - 1800000) // 30 minutes ago
    });
    
    activities.push({
      userId: regularUser.id,
      action: 'Viewed Feeding Area',
      details: 'Feed ID: 3',
      ip: '192.168.1.100',
      createdAt: new Date(now - 900000) // 15 minutes ago
    });
    
    activities.push({
      userId: adminUser.id,
      action: 'Logged in',
      ip: '192.168.1.50',
      createdAt: new Date(now - 7200000) // 2 hours ago
    });
    
    activities.push({
      userId: adminUser.id,
      action: 'Viewed Admin Dashboard',
      ip: '192.168.1.50',
      createdAt: new Date(now - 7000000)
    });
    
    await ActivityLog.bulkCreate(activities);
    console.log(`✅ Created ${activities.length} activity logs`);
    
    console.log('\n🎉 Database seeded successfully!');
    console.log('\n📋 Login credentials:');
    console.log('   Admin: admin@udderstrength.gym / cctv-admin');
    console.log('   Viewer: viewer@udderstrength.gym / cctv-viewer');
    console.log('');
    
  } catch (error) {
    console.error('❌ Error seeding database:', error);
  } finally {
    await sequelize.close();
    process.exit();
  }
};

seedDatabase();
