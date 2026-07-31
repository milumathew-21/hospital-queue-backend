import fs from 'fs';
import path from 'path';
import logger from '../utils/logger.js';

const dbDir = path.resolve('./data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbFilePath = path.join(dbDir, 'hospital_db.json');

class JSONDatabase {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = {
      doctors: [],
      patients: [],
      doctor_schedules: [],
      appointments: [],
    };
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        this.data = JSON.parse(raw);
        logger.info(`Loaded persistent database from ${this.filePath}`);
      } else {
        this.save();
        logger.info(`Initialized empty database file at ${this.filePath}`);
      }
    } catch (err) {
      logger.error('Failed to load database file, resetting', err);
      this.save();
    }
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      logger.error('Failed to write database file', err);
    }
  }

  // Generic DB Methods
  find(collection, filterFn) {
    if (!this.data[collection]) return [];
    if (!filterFn) return [...this.data[collection]];
    return this.data[collection].filter(filterFn);
  }

  findOne(collection, filterFn) {
    if (!this.data[collection]) return null;
    return this.data[collection].find(filterFn) || null;
  }

  insert(collection, record) {
    if (!this.data[collection]) this.data[collection] = [];
    const now = new Date().toISOString();
    const newRecord = {
      ...record,
      created_at: record.created_at || now,
      updated_at: record.updated_at || now,
    };
    this.data[collection].push(newRecord);
    this.save();
    return newRecord;
  }

  update(collection, filterFn, updates) {
    if (!this.data[collection]) return null;
    const index = this.data[collection].findIndex(filterFn);
    if (index === -1) return null;

    const existing = this.data[collection][index];
    const updatedRecord = {
      ...existing,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.data[collection][index] = updatedRecord;
    this.save();
    return updatedRecord;
  }

  delete(collection, filterFn) {
    if (!this.data[collection]) return false;
    const initialLen = this.data[collection].length;
    this.data[collection] = this.data[collection].filter((item) => !filterFn(item));
    const deleted = this.data[collection].length < initialLen;
    if (deleted) this.save();
    return deleted;
  }
}

const db = new JSONDatabase(dbFilePath);

export function initSchema() {
  logger.info('Database schema initialized.');
}

export default db;
