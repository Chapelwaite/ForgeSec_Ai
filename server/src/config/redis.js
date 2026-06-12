'use strict';

const IORedis = require('ioredis');
const { env } = require('./env');
const logger = require('./logger');

// BullMQ requires maxRetriesPerRequest = null on its connection.
let connection = null;

function getRedisConnection() {
  if (connection) return connection;
  connection = new IORedis(env.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: false,
  });
  connection.on('error', (err) => {
    // Don't crash the API if Redis is briefly unavailable; the queue layer
    // degrades to inline execution when configured.
    logger.warn('Redis connection error:', err.message);
  });
  connection.on('connect', () => logger.info('Redis connected'));
  return connection;
}

module.exports = { getRedisConnection };
