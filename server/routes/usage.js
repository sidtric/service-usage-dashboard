import { Router } from 'express';
import { buildDashboardSummary, loadUsageData } from '../services/usageService.js';

const router = Router();

async function getRecords() {
  return loadUsageData();
}

router.get('/', async (req, res, next) => {
  try {
    const { records, duplicatesRemoved } = await getRecords();
    const selectedService = typeof req.query.service === 'string'
      ? req.query.service.trim().toLowerCase()
      : '';
    const filtered = selectedService
      ? records.filter((record) => record.service === selectedService)
      : records;

    res.json({
      records: filtered,
      count: filtered.length,
      duplicates_removed: duplicatesRemoved,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/summary', async (_req, res, next) => {
  try {
    const { records, duplicatesRemoved } = await getRecords();
    res.json(buildDashboardSummary(records, duplicatesRemoved));
  } catch (error) {
    next(error);
  }
});

export default router;
