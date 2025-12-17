const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');

const UserStats = sequelize.define('UserStats', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  feedsViewed: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  },
  watchTimeMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  },
  loginCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  },
  lastLoginAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  updatedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'user_stats',
  timestamps: true
});

// Define relationship
UserStats.belongsTo(User, { foreignKey: 'userId' });
User.hasOne(UserStats, { foreignKey: 'userId' });

module.exports = UserStats;
