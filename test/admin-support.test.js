const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { create } = require('../admin-support');

const userId = 'c29fc0bb-d6d1-4f3a-a95f-d78831871302';
const installationId = '74c3e3a9-378a-4388-b201-063c37b1fa46';

function fixture(fetchHandler) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nib-support-'));
  const previousFetch = global.fetch;
  const previousLastAuthUrl = global.lastAuthUrl;
  global.fetch = (url, options) => {
    const parsed = new URL(url);
    if (parsed.pathname.endsWith('/auth/v1/otp')) global.lastAuthUrl = parsed;
    return fetchHandler(url, options);
  };
  const file = path.join(dir, 'account.bin');
  const client = create({
    file,
    installationFile: path.join(dir, 'installation-id.txt'),
    config: { supabaseUrl: 'https://project.supabase.co', anonKey: 'public-key' },
    encrypt: value => Buffer.from(value),
    decrypt: value => value.toString(),
    appVersion: () => '1.2.3'
  });
  return {
    client,
    file,
    close() {
      global.fetch = previousFetch;
      if (previousLastAuthUrl === undefined) delete global.lastAuthUrl;
      else global.lastAuthUrl = previousLastAuthUrl;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
}

function ok(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

async function connect(client) {
  await client.startEmailLink('person@example.com');
  const redirect = new URL(global.lastAuthUrl.searchParams.get('redirect_to'));
  const state = redirect.searchParams.get('state');
  await client.finishEmailLink({
    state,
    access_token: 'a'.repeat(32),
    refresh_token: 'r'.repeat(32),
    expires_in: 3600
  });
}

test('support telemetry stays idle until consent is enabled', async () => {
  let requests = 0;
  const ctx = fixture(async () => { requests++; return ok({}); });
  try {
    assert.equal(ctx.client.trackFeature('notes'), false);
    await ctx.client.flushUsage();
    assert.equal(requests, 0);
    assert.equal(ctx.client.status().consent, false);
  } finally { ctx.close(); }
});

test('consented feature usage is registered and uploaded as an aggregate', async () => {
  const requests = [];
  const ctx = fixture(async (url, options = {}) => {
    const parsed = new URL(url);
    requests.push({ url: parsed, options });
    if (parsed.pathname.endsWith('/auth/v1/user')) return ok({ id: userId, email: 'person@example.com' });
    if (parsed.pathname.endsWith('/rest/v1/nib_installations')) return ok([{ installation_id: installationId }]);
    return ok({});
  });
  try {
    await connect(ctx.client);
    await ctx.client.setConsent(true);
    assert.equal(ctx.client.trackFeature('notes'), true);
    assert.equal(ctx.client.trackFeature('not-a-feature'), false);
    await ctx.client.flushUsage();

    const usage = requests.find(request => request.url.pathname.endsWith('/rest/v1/rpc/nib_record_usage'));
    assert.ok(usage);
    assert.equal(JSON.parse(usage.options.body).p_feature_key, 'notes');
    assert.equal(JSON.parse(usage.options.body).p_event_count, 1);
    assert.ok(requests.some(request => request.url.pathname.endsWith('/rest/v1/nib_installations')));
  } finally { ctx.close(); }
});

test('unrecognized server actions are never executed and are failed safely', async () => {
  let acknowledgement;
  const ctx = fixture(async (url, options = {}) => {
    const parsed = new URL(url);
    if (parsed.pathname.endsWith('/auth/v1/user')) return ok({ id: userId, email: 'person@example.com' });
    if (parsed.pathname.endsWith('/rest/v1/nib_installations')) return ok([{ installation_id: installationId }]);
    if (parsed.pathname.endsWith('/rest/v1/rpc/nib_claim_admin_actions')) {
      return ok([{ id: 'action-1', status: 'delivered', action_type: 'run_script', payload: { command: 'bad' } }]);
    }
    if (parsed.pathname.endsWith('/rest/v1/rpc/nib_ack_admin_action')) {
      acknowledgement = JSON.parse(options.body);
      return ok({});
    }
    return ok({});
  });
  try {
    await connect(ctx.client);
    await ctx.client.setConsent(true);
    let executed = false;
    await ctx.client.pollActions(async () => { executed = true; });
    assert.equal(executed, false);
    assert.equal(acknowledgement.p_status, 'failed');
    assert.equal(acknowledgement.p_result_summary, 'unsupported_action');
  } finally { ctx.close(); }
});

test('failed telemetry deletion remains queued across restart', async () => {
  const ctx = fixture(async (url, options = {}) => {
    const parsed = new URL(url);
    if (parsed.pathname.endsWith('/auth/v1/user')) return ok({ id: userId, email: 'person@example.com' });
    if (parsed.pathname.endsWith('/rest/v1/nib_installations')) return ok([{ installation_id: installationId }]);
    if (parsed.pathname.endsWith('/rest/v1/rpc/nib_revoke_telemetry')) return ok({ message: 'offline' }, 503);
    return ok({});
  });
  try {
    await connect(ctx.client);
    await ctx.client.setConsent(true);
    const result = await ctx.client.setConsent(false);
    assert.match(result.warning, /retry when online/i);
    const saved = JSON.parse(fs.readFileSync(ctx.file, 'utf8').toString());
    assert.equal(saved.consent, false);
    assert.equal(saved.revokePending, true);
  } finally { ctx.close(); }
});
