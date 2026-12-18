import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../app.js';
import healthRouter from '../routes/health.js';
import usageRouter from '../routes/usage.js';

function captureResponse() {
  return {
    body: undefined,
    json(body) {
      this.body = body;
    },
  };
}

function findRouteHandler(router, path) {
  const layer = router.stack.find((entry) => entry.route?.path === path && entry.route.methods.get);
  assert.ok(layer, `Expected GET ${path} to be registered`);
  return layer.route.stack[0].handle;
}

test('health endpoint is registered and returns an ok status', () => {
  const mount = app._router.stack.find((layer) => layer.name === 'router' && layer.handle === healthRouter);
  assert.ok(mount, 'Expected app.js to mount the health router');
  assert.equal(mount.regexp.test('/api/health'), true);

  const handler = findRouteHandler(healthRouter, '/');
  const response = captureResponse();

  handler({}, response);
  assert.deepEqual(response.body, { status: 'ok' });
});

test('usage and service-filtered handlers return expected records', async () => {
  const handler = findRouteHandler(usageRouter, '/');
  const next = (error) => { if (error) throw error; };

  const allResponse = captureResponse();
  await handler({ query: {} }, allResponse, next);
  assert.ok(allResponse.body.count > 0);
  assert.equal(allResponse.body.count, allResponse.body.records.length);

  const filteredResponse = captureResponse();
  await handler({ query: { service: 'payments-api' } }, filteredResponse, next);
  assert.ok(filteredResponse.body.count > 0);
  assert.ok(filteredResponse.body.records.every((record) => record.service === 'payments-api'));
});
