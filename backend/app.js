import cors from 'cors';
import express from 'express';
import apiRoutes from './routes/apiRoutes.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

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
