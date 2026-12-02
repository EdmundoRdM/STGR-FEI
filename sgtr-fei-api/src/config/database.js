require('dotenv').config();
const { Sequelize } = require('sequelize');

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'mysql',
    logging: false,
    pool: {
      max: parseInt(process.env.DB_POOL_MAX || '', 10) || 15,
      min: parseInt(process.env.DB_POOL_MIN || '', 10) || 2,
      acquire: 30000,
      idle: 10000
    }
  }
);

module.exports = sequelize;
