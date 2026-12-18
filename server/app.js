import express from 'express';
import healthRouter from './routes/health.js';
import usageRouter from './routes/usage.js';

const app = express();

app.use('/api/health', healthRouter);
app.use('/api/usage', usageRouter);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Unable to load service usage data' });
});

export default app;
