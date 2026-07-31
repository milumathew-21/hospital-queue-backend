import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

import { initSchema } from './config/database.js';
import seedInitialData from './utils/seedData.js';
import logger from './utils/logger.js';
import EventService from './services/eventService.js';

import appointmentRoutes from './routes/appointmentRoutes.js';
import queueRoutes from './routes/queueRoutes.js';
import slotRoutes from './routes/slotRoutes.js';
import errorHandler from './middlewares/errorHandler.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Initialize WebSockets
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

EventService.init(io);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend dashboard
const publicPath = path.resolve('./public');
app.use(express.static(publicPath));

// Request logger middleware
app.use((req, res, next) => {
  logger.info(`HTTP ${req.method} ${req.url}`);
  next();
});

// API Routes
app.use('/api/appointments', appointmentRoutes);
app.use('/api/doctors', queueRoutes);
app.use('/api/doctors', slotRoutes);

// Health Check Endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'UP',
    service: 'Hospital Appointment & Queue Management System',
    timestamp: new Date().toISOString(),
    redis: 'active',
  });
});

// Global Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

// Initialize DB and start server
async function startServer() {
  try {
    initSchema();
    await seedInitialData();

    server.listen(PORT, () => {
      logger.info(`========================================================`);
      logger.info(` Hospital Queue Backend Server running on port ${PORT} `);
      logger.info(` API Dashboard: http://localhost:${PORT} `);
      logger.info(` Health Check: http://localhost:${PORT}/health `);
      logger.info(`========================================================`);
    });
  } catch (err) {
    logger.error('Failed to start hospital backend server:', err);
    process.exit(1);
  }
}

startServer();

export { app, server };
