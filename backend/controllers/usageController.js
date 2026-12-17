import { loadDataset } from '../data/datasetLoader.js';
import {
  getServicesCatalog,
  getUsageAnalytics,
} from '../services/usageService.js';
import { isValidIsoDate } from '../utils/dataValidation.js';

export function getHealth(req, res, next) {
  try {
    const dataset = loadDataset();
    res.status(200).json({
      status: 'ok',
      service: 'service-usage-dashboard-api',
      timestamp: new Date().toISOString(),
      dataset: {
        sourceFile: dataset.sourceFile,
        rawRecords: dataset.dataQuality.rawCount,
        validRecords: dataset.dataQuality.validCount,
        lastModified: dataset.lastModified,
      },
    });
  } catch (err) {
    next(err);
  }
}

export function getServices(req, res, next) {
  try {
    const catalog = getServicesCatalog();
    res.status(200).json(catalog);
  } catch (err) {
    next(err);
  }
}

export function getUsage(req, res, next) {
  try {
    const { service, startDate, endDate, search } = req.query;

    if (startDate && !isValidIsoDate(String(startDate))) {
      return res.status(400).json({
        error: 'Invalid startDate parameter. Expected YYYY-MM-DD format.',
      });
    }

    if (endDate && !isValidIsoDate(String(endDate))) {
      return res.status(400).json({
        error: 'Invalid endDate parameter. Expected YYYY-MM-DD format.',
      });
    }

    if (startDate && endDate && String(startDate) > String(endDate)) {
      return res.status(400).json({
        error: 'startDate must be on or before endDate.',
      });
    }

    const analytics = getUsageAnalytics({
      service: service ? String(service) : undefined,
      startDate: startDate ? String(startDate) : undefined,
      endDate: endDate ? String(endDate) : undefined,
      search: search ? String(search) : undefined,
    });

    return res.status(200).json(analytics);
  } catch (err) {
    return next(err);
  }
}
