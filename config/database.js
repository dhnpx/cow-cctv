const { Sequelize } = require('sequelize');
const path = require('path');

const env = process.env.NODE_ENV || 'development';

const config = {
  development: {
    storage: path.join(__dirname, '../database.sqlite'),
    dialect: 'sqlite',
    logging: console.log
  },
  test: {
    storage: ':memory:',
    dialect: 'sqlite',
    logging: false
  },
  production: {
    storage: path.join(__dirname, '../database.sqlite'),
    dialect: 'sqlite',
    logging: false
  }
};

const sequelize = new Sequelize({
  ...config[env],
  define: {
    timestamps: true,
    underscored: true
  }
});

module.exports = {
  sequelize,
  Sequelize
};
