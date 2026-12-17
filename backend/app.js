import cors from 'cors';
import express from 'express';
import apiRoutes from './routes/apiRoutes.js';

function buildCorsOptions() {
  const rawOrigin = (process.env.CORS_ORIGIN || '').trim();
  if (!rawOrigin || rawOrigin === '*') {
    return { origin: '*' };
  }

  const allowedOrigins = rawOrigin
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return {
    origin(origin, callback) {
      // Allow non-browser requests (health checks, curl, Supertest)
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} is not allowed by CORS.`));
    },
  };
}

export function createApp() {
  const app = express();

  app.use(cors(buildCorsOptions()));
  app.use(express.json());

  app.get('/', (req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'service-usage-dashboard-api',
      endpoints: ['/api/health', '/api/services', '/api/usage'],
    });
  });

  app.use('/api', apiRoutes);

  app.use((req, res) => {
    res.status(404).json({
      error: `Route ${req.method} ${req.originalUrl} not found.`,
    });
  });

  // Centralized error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    const payload = {
      error: err.message || 'Internal server error',
    };
    if (err.details) {
      payload.details = err.details;
    }
    res.status(statusCode).json(payload);
  });

  return app;
}

export default createApp();
