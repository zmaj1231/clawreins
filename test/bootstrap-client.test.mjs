import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import https from 'node:https';
import { Readable } from 'node:stream';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { redeemMemberEnrollmentToken } = require('../dist/lib/watchtower-client.js');
const {
  getWatchtowerConfigPath,
  resolveWatchtowerEnrollment,
  saveWatchtowerSettings,
} = require('../dist/storage/WatchtowerConfig.js');

test('resolveWatchtowerEnrollment reads token from environment', async () => {
  const originalToken = process.env.REINS_MEMBER_ENROLLMENT_TOKEN;
  const originalBaseUrl = process.env.REINS_CLOUD_BASE_URL;
  try {
    process.env.REINS_MEMBER_ENROLLMENT_TOKEN = 'bootstrap_123';
    process.env.REINS_CLOUD_BASE_URL = 'https://app-staging.pegasi.ai';
    const enrollment = await resolveWatchtowerEnrollment();
    assert.deepEqual(enrollment, {
      token: 'bootstrap_123',
      baseUrl: 'https://app-staging.pegasi.ai',
    });
  } finally {
    if (originalToken === undefined) {
      delete process.env.REINS_MEMBER_ENROLLMENT_TOKEN;
    } else {
      process.env.REINS_MEMBER_ENROLLMENT_TOKEN = originalToken;
    }
    if (originalBaseUrl === undefined) {
      delete process.env.REINS_CLOUD_BASE_URL;
    } else {
      process.env.REINS_CLOUD_BASE_URL = originalBaseUrl;
    }
  }
});

test('redeemMemberEnrollmentToken exchanges a token for an org-scoped api key', async () => {
  const originalRequest = https.request;
  const captured = {};

  https.request = (options, callback) => {
    Object.assign(captured, options);
    const response = new Readable({ read() {} });
    response.statusCode = 200;
    process.nextTick(() => {
      callback(response);
      response.push(JSON.stringify({
        api_key: 'cr_test_key',
        user: { id: 'usr_alpha', name: 'Alpha Org', email: 'alpha@example.com', role: 'member', org_id: 'org_alpha' },
        enrollment: { id: 'enr_123', prefix: 'enr_', expires_at: '2026-06-02T00:00:00.000Z' },
      }));
      response.push(null);
    });

    return {
      on() { return this; },
      write() {},
      end() {},
      destroy() {},
    };
  };

  try {
    const result = await redeemMemberEnrollmentToken('bootstrap_123', 'https://app-staging.pegasi.ai');
    assert.equal(result.api_key, 'cr_test_key');
    assert.deepEqual(result.user, {
      id: 'usr_alpha',
      name: 'Alpha Org',
      email: 'alpha@example.com',
      role: 'member',
      org_id: 'org_alpha',
    });
    assert.match(String(captured.path), /\/api\/auth\/member-enrollment\/redeem$/);
  } finally {
    https.request = originalRequest;
  }
});

test('saveWatchtowerSettings writes enrollmentToken into config', async () => {
  const tempRoot = mkdtempSync(join(tmpdir(), 'reins-bootstrap-'));
  const originalOpenClawHome = process.env.OPENCLAW_HOME;
  try {
    process.env.OPENCLAW_HOME = join(tempRoot, '.openclaw');
    await saveWatchtowerSettings({
      enrollmentToken: 'bootstrap_456',
      baseUrl: 'https://app-staging.pegasi.ai',
    });
    const config = JSON.parse(readFileSync(getWatchtowerConfigPath(), 'utf8'));
    assert.equal(config.watchtower.enrollmentToken, 'bootstrap_456');
    assert.equal(config.watchtower.baseUrl, 'https://app-staging.pegasi.ai');
  } finally {
    if (originalOpenClawHome === undefined) {
      delete process.env.OPENCLAW_HOME;
    } else {
      process.env.OPENCLAW_HOME = originalOpenClawHome;
    }
  }
});

test('resolveWatchtowerEnrollment reads token from saved config', async () => {
  const tempRoot = mkdtempSync(join(tmpdir(), 'reins-bootstrap-saved-'));
  const originalOpenClawHome = process.env.OPENCLAW_HOME;
  const originalToken = process.env.REINS_MEMBER_ENROLLMENT_TOKEN;
  try {
    process.env.OPENCLAW_HOME = join(tempRoot, '.openclaw');
    delete process.env.REINS_MEMBER_ENROLLMENT_TOKEN;
    await saveWatchtowerSettings({
      enrollmentToken: 'bootstrap_saved_789',
      baseUrl: 'https://app-staging.pegasi.ai',
    });
    const enrollment = await resolveWatchtowerEnrollment();
    assert.deepEqual(enrollment, {
      token: 'bootstrap_saved_789',
      baseUrl: 'https://app-staging.pegasi.ai',
    });
  } finally {
    if (originalOpenClawHome === undefined) {
      delete process.env.OPENCLAW_HOME;
    } else {
      process.env.OPENCLAW_HOME = originalOpenClawHome;
    }
    if (originalToken === undefined) {
      delete process.env.REINS_MEMBER_ENROLLMENT_TOKEN;
    } else {
      process.env.REINS_MEMBER_ENROLLMENT_TOKEN = originalToken;
    }
  }
});
