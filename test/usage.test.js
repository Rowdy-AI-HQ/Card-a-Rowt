import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { usageCardModel, createUsageClient } from '../src/usage.js';

test('usage card shows dynamic percent remaining, not hard-coded', () => {
  const model = usageCardModel({
    used: 26, limit: 100, percentUsed: 26, percentRemaining: 74,
    resetAt: '2026-12-28T06:00:00.000Z', warningLevel: 'none', warning: null
  });
  assert.equal(model.label, 'Usage remaining');
  assert.equal(model.headline, '74% left');
  assert.match(model.detail, /26 of 100/);
  assert.match(model.resetText, /Resets/);
  const other = usageCardModel({ used: 5, limit: 100, percentUsed: 5, percentRemaining: 95, resetAt: '2026-12-28T06:00:00.000Z' });
  assert.equal(other.headline, '95% left');
});

test('usage card warnings and limit-reached state', () => {
  const warn = usageCardModel({ used: 85, limit: 100, percentUsed: 85, percentRemaining: 15, warningLevel: '80', warning: '80% used' });
  assert.equal(warn.warningLevel, '80');
  const full = usageCardModel({ used: 100, limit: 100, percentUsed: 100, percentRemaining: 0, warningLevel: 'full', warning: 'wait' });
  assert.equal(full.headline, '0% left');
  assert.equal(full.limitReached, true);
});

test('usage client check handles 429 and refund', async () => {
  const calls = [];
  const client = createUsageClient({
    deviceId: 'device-test-1',
    fetchImpl: async (url) => {
      calls.push(url);
      if (url.endsWith('/chat/check')) {
        return { ok: false, status: 429, json: async () => ({ ok: false, message: 'wait until next week', percentRemaining: 0 }) };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, used: 0, limit: 100, percentUsed: 0, percentRemaining: 100 }) };
    }
  });
  const gate = await client.checkChat();
  assert.equal(gate.allowed, false);
  assert.match(gate.message, /wait/);
  const refunded = await client.refundChat();
  assert.equal(refunded.used, 0);
  assert.equal(calls.length, 2);
});

test('app renders dark usage card in sidebar and composer', async () => {
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /Usage remaining/);
  assert.match(app, /usage-card/);
  assert.match(app, /checkChat/);
  assert.match(app, /refundChat/);
});
