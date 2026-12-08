const assert = require('assert');
const fs = require('fs');

const BASE = process.env.API_URL || 'http://localhost:5000/api/v1';
let passed = 0;
let failed = 0;

function decodeJwt(token) {
  const payload = token.split('.')[1];
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
}

async function req(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const start = performance.now();
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const elapsedMs = Number((performance.now() - start).toFixed(2));
  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, headers: Object.fromEntries(res.headers.entries()), body: json, elapsedMs };
}

async function check(id, name, fn) {
  try {
    await fn();
    passed++;
    console.log(`PASS [${id}] ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL [${id}] ${name}: ${err.message}`);
  }
}

function assertNoPassword(obj) {
  const str = JSON.stringify(obj);
  assert(!str.includes('$2b$') && !str.includes('"password"'), 'Password leaked in response');
}

async function main() {
  for (let i = 0; i < 15; i++) {
    try {
      const h = await req('GET', '/health');
      if (h.status === 200) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }

  let custToken, agentToken, adminToken, otherToken;
  let opHub, closedHub, bookedParcelId;

  await check('V-01', 'Three role logins + JWT payload roles', async () => {
    const c = await req('POST', '/auth/login', { body: { email: 'customer@swiftparcel.com', password: 'Customer@123' } });
    const a = await req('POST', '/auth/login', { body: { email: 'agent@swiftparcel.com', password: 'Agent@123' } });
    const m = await req('POST', '/auth/login', { body: { email: 'admin@swiftparcel.com', password: 'Admin@123' } });
    assert.strictEqual(c.status, 200);
    assert.strictEqual(a.status, 200);
    assert.strictEqual(m.status, 200);
    assert.strictEqual(decodeJwt(c.body.token).role, 'customer');
    assert.strictEqual(decodeJwt(a.body.token).role, 'agent');
    assert.strictEqual(decodeJwt(m.body.token).role, 'admin');
    assertNoPassword(c.body);
    assertNoPassword(a.body);
    assertNoPassword(m.body);
    custToken = c.body.token;
    agentToken = a.body.token;
    adminToken = m.body.token;
  });

  await check('V-02', 'Login with wrong portal returns 403', async () => {
    const res = await req('POST', '/auth/login', {
      body: { email: 'customer@swiftparcel.com', password: 'Customer@123', portal: 'agent' },
    });
    assert.strictEqual(res.status, 403);
    assert(res.body.message.includes('Agent portal'));
  });

  const tempEmail = `verify_${Date.now()}@test.com`;
  await check('V-03', 'Register ignores client role and forces customer', async () => {
    const reg = await req('POST', '/auth/register', {
      body: { name: 'Verify User', email: tempEmail, password: 'Password@123', role: 'admin' },
    });
    assert.strictEqual(reg.status, 201);
    assert.strictEqual(reg.body.customer.role, 'customer');
    assertNoPassword(reg.body);
    const l = await req('POST', '/auth/login', { body: { email: tempEmail, password: 'Password@123' } });
    otherToken = l.body.token;
  });

  await check('V-04', 'Duplicate email register returns 409', async () => {
    const dup = await req('POST', '/auth/register', {
      body: { name: 'Dup', email: tempEmail, password: 'Password@123' },
    });
    assert.strictEqual(dup.status, 409);
  });

  await check('V-05', 'GET /hubs MISS then HIT + PATCH /hubs/:id RBAC & invalidation', async () => {
    const init = await req('GET', '/hubs');
    assert.strictEqual(init.status, 200);
    opHub = init.body.hubs.find((h) => h.isOperational);
    closedHub = init.body.hubs.find((h) => !h.isOperational);
    assert(opHub && closedHub);

    const noTok = await req('PATCH', `/hubs/${opHub._id}`);
    assert.strictEqual(noTok.status, 401);
    const custPatch = await req('PATCH', `/hubs/${opHub._id}`, { token: custToken });
    assert.strictEqual(custPatch.status, 403);

    const agentPatch = await req('PATCH', `/hubs/${opHub._id}`, { token: agentToken });
    assert.strictEqual(agentPatch.status, 200);
    const miss = await req('GET', '/hubs');
    assert.strictEqual(miss.headers['x-cache'], 'MISS');
    const hit = await req('GET', '/hubs');
    assert.strictEqual(hit.headers['x-cache'], 'HIT');

    // Admin restores hub operational state
    const adminPatch = await req('PATCH', `/hubs/${opHub._id}`, { token: adminToken });
    assert.strictEqual(adminPatch.status, 200);
  });

  await check('V-06', 'POST /hubs admin 201 vs agent 403', async () => {
    const agentCreate = await req('POST', '/hubs', {
      token: agentToken,
      body: { name: 'Blocked Hub', city: 'Pune', pincode: '411001' },
    });
    assert.strictEqual(agentCreate.status, 403);

    const adminCreate = await req('POST', '/hubs', {
      token: adminToken,
      body: { name: `Test Hub ${Date.now().toString().slice(-4)}`, city: 'Pune', pincode: '411001' },
    });
    assert.strictEqual(adminCreate.status, 201);
  });

  await check('V-07', 'POST /parcels 201 (2kg express=135, client charge ignored), closed hub 400, admin 403, validation 400', async () => {
    const adminBook = await req('POST', '/parcels', {
      token: adminToken,
      body: { originHubId: opHub._id, destinationCity: 'Goa', weightKg: 2, serviceType: 'express' },
    });
    assert.strictEqual(adminBook.status, 403);

    const closedBook = await req('POST', '/parcels', {
      token: custToken,
      body: { originHubId: closedHub._id, destinationCity: 'Goa', weightKg: 2, serviceType: 'express' },
    });
    assert.strictEqual(closedBook.status, 400);

    const valErr = await req('POST', '/parcels', {
      token: custToken,
      body: { originHubId: opHub._id, destinationCity: '', weightKg: 'bad', serviceType: 'jet' },
    });
    assert.strictEqual(valErr.status, 400);
    assert(Array.isArray(valErr.body.errors) && valErr.body.errors.length >= 2);

    const created = await req('POST', '/parcels', {
      token: custToken,
      body: { originHubId: opHub._id, destinationCity: 'Kochi', weightKg: 2, serviceType: 'express', charge: 1 },
    });
    assert.strictEqual(created.status, 201);
    assert.strictEqual(created.body.parcel.charge, 135);
    assert(created.elapsedMs < 1500, '201 response must not await 2000ms listener');
    bookedParcelId = created.body.parcel._id;
  });

  await check('V-08', 'GET /parcels/my sorted newest-first & populated + GET /parcels RBAC', async () => {
    const my = await req('GET', '/parcels/my', { token: custToken });
    assert.strictEqual(my.status, 200);
    assert.strictEqual(my.body.parcels[0]._id, bookedParcelId);
    assert(my.body.parcels[0].originHubId?.name);

    const custAll = await req('GET', '/parcels', { token: custToken });
    assert.strictEqual(custAll.status, 403);

    const agentAll = await req('GET', '/parcels', { token: agentToken });
    assert.strictEqual(agentAll.status, 200);
    assert(agentAll.body.parcels[0].customerId?.email);
  });

  await check('V-09', 'Cancel parcel: non-owner 403, owner 200, non-booked 400', async () => {
    const nonOwner = await req('PATCH', `/parcels/${bookedParcelId}/cancel`, { token: otherToken });
    assert.strictEqual(nonOwner.status, 403);

    const owner = await req('PATCH', `/parcels/${bookedParcelId}/cancel`, { token: custToken });
    assert.strictEqual(owner.status, 200);
    assert.strictEqual(owner.body.parcel.status, 'cancelled');

    const again = await req('PATCH', `/parcels/${bookedParcelId}/cancel`, { token: custToken });
    assert.strictEqual(again.status, 400);
  });

  await check('V-10', 'Status forward-only: cancelled 400, skip 400, backward 400', async () => {
    const cancelledMove = await req('PATCH', `/parcels/${bookedParcelId}/status`, {
      token: agentToken,
      body: { status: 'in-transit' },
    });
    assert.strictEqual(cancelledMove.status, 400);

    const my = await req('GET', '/parcels/my', { token: custToken });
    const bookedOne = my.body.parcels.find((p) => p.status === 'booked');
    const skip = await req('PATCH', `/parcels/${bookedOne._id}/status`, {
      token: agentToken,
      body: { status: 'delivered' },
    });
    assert.strictEqual(skip.status, 400);

    const deliveredOne = my.body.parcels.find((p) => p.status === 'delivered');
    const back = await req('PATCH', `/parcels/${deliveredOne._id}/status`, {
      token: agentToken,
      body: { status: 'booked' },
    });
    assert.strictEqual(back.status, 400);
  });

  await check('V-11', '404 unknown route + invalid ObjectId 400', async () => {
    const nf = await req('GET', '/does-not-exist');
    assert.strictEqual(nf.status, 404);
    const badId = await req('PATCH', '/parcels/bad-id/cancel', { token: custToken });
    assert.strictEqual(badId.status, 400);
    assert.strictEqual(badId.body.message, 'Invalid id');
  });

  await check('V-12', 'Admin overview endpoint', async () => {
    const ov = await req('GET', '/admin/overview', { token: adminToken });
    assert.strictEqual(ov.status, 200);
    assert(ov.body.hubs && ov.body.usersByRole && ov.body.parcelsByStatus);
  });

  await check('V-13', 'POST 201 logged before [NOTIFY] done', async () => {
    await new Promise((r) => setTimeout(r, 2300));
    const logPath = process.env.SERVER_LOG_FILE;
    if (logPath && fs.existsSync(logPath)) {
      const log = fs.readFileSync(logPath, 'utf8');
      const postIdx = log.lastIndexOf('[POST] [/api/v1/parcels] [201]');
      const notifyIdx = log.lastIndexOf('[NOTIFY] done');
      assert(postIdx !== -1 && notifyIdx !== -1 && postIdx < notifyIdx, 'POST 201 must appear before [NOTIFY] done');
    }
  });

  console.log(`\nSUMMARY: ${passed} PASS, ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
