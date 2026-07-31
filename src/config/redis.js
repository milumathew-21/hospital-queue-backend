import Redis from 'ioredis';
import logger from '../utils/logger.js';

class InMemoryRedis {
  constructor() {
    this.storage = new Map();
    this.lists = new Map();
    this.ttls = new Map();
    logger.info('Initialized embedded In-Memory Redis Emulator (Fallback mode)');
  }

  // Key-Value operations with TTL
  async get(key) {
    if (this.ttls.has(key) && Date.now() > this.ttls.get(key)) {
      this.storage.delete(key);
      this.ttls.delete(key);
      return null;
    }
    return this.storage.get(key) || null;
  }

  async setex(key, seconds, value) {
    this.storage.set(key, String(value));
    this.ttls.set(key, Date.now() + seconds * 1000);
    return 'OK';
  }

  async del(key) {
    const sDel = this.storage.delete(key);
    const lDel = this.lists.delete(key);
    this.ttls.delete(key);
    return sDel || lDel ? 1 : 0;
  }

  // Queue / List Operations (RPUSH, LRANGE, LREM, LPOP)
  async rpush(key, ...values) {
    if (!this.lists.has(key)) {
      this.lists.set(key, []);
    }
    const list = this.lists.get(key);
    for (const val of values) {
      list.push(String(val));
    }
    return list.length;
  }

  async lrange(key, start, stop) {
    const list = this.lists.get(key) || [];
    const len = list.length;
    if (len === 0) return [];
    
    let normStart = start < 0 ? len + start : start;
    let normStop = stop < 0 ? len + stop : stop;

    normStart = Math.max(0, normStart);
    normStop = Math.min(len - 1, normStop);

    if (normStart > normStop) return [];
    return list.slice(normStart, normStop + 1);
  }

  async lrem(key, count, value) {
    const list = this.lists.get(key);
    if (!list) return 0;
    const strVal = String(value);
    let removed = 0;

    if (count === 0) {
      // Remove all matching
      const initial = list.length;
      const filtered = list.filter((item) => item !== strVal);
      removed = initial - filtered.length;
      this.lists.set(key, filtered);
    } else if (count > 0) {
      // Remove first `count` occurrences from head to tail
      for (let i = 0; i < list.length && removed < count; ) {
        if (list[i] === strVal) {
          list.splice(i, 1);
          removed++;
        } else {
          i++;
        }
      }
    }
    return removed;
  }

  async lpop(key) {
    const list = this.lists.get(key);
    if (!list || list.length === 0) return null;
    return list.shift();
  }

  async flushall() {
    this.storage.clear();
    this.lists.clear();
    this.ttls.clear();
    return 'OK';
  }
}

let redisClient;

const host = process.env.REDIS_HOST || '127.0.0.1';
const port = parseInt(process.env.REDIS_PORT || '6379', 10);
const password = process.env.REDIS_PASSWORD || undefined;

// Create ioredis instance
const realRedis = new Redis({
  host,
  port,
  password,
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  retryStrategy: () => null, // Do not retry infinitely if server is down
});

try {
  await realRedis.connect();
  redisClient = realRedis;
  logger.info(`Connected to external Redis server at ${host}:${port}`);
} catch (err) {
  logger.warn(`Could not connect to external Redis server (${err.message}). Switching to In-Memory Redis Fallback.`);
  redisClient = new InMemoryRedis();
}

export default redisClient;
