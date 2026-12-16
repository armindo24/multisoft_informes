var assert = require('assert');
var fs = require('fs');
var vm = require('vm');
var EventEmitter = require('events');
var source = fs.readFileSync(require('path').join(__dirname, '../db_integrado.js'), 'utf8');
function tick() { return new Promise(function (resolve) { setImmediate(resolve); }); }
async function harness(options) {
    options = options || {};
    var clients = [];
    var queries = [];
    var failures = options.connectFailures || [];
    function FakeClient() { EventEmitter.call(this); clients.push(this); this.index = clients.length - 1; }
    FakeClient.prototype = Object.create(EventEmitter.prototype);
    FakeClient.prototype.connect = function (configOrCallback, cb) {
        cb = typeof configOrCallback === 'function' ? configOrCallback : cb;
        var failed = failures[this.index];
        setImmediate(function () { cb(failed ? Object.assign(new Error('Database server not found'), { code: options.engine === 'sqlanywhere' ? -100 : 'ECONNREFUSED' }) : null); });
    };
    FakeClient.prototype.end = function (cb) { setImmediate(function () { cb(null); }); };
    FakeClient.prototype.query = function (sql, cb) {
        queries.push(sql);
        var failed = this.index === 0 && options.queryError;
        setImmediate(function () { cb(failed || null, options.engine === 'sqlanywhere' ? [{ ok: 1 }] : { rows: [{ ok: 1 }] }); });
    };
    FakeClient.prototype.exec = FakeClient.prototype.query;
    FakeClient.prototype.disconnect = FakeClient.prototype.end;
    var sandbox = { module: { exports: {} }, console: { log: function () {}, warn: function () {}, error: function () {} },
        require: function (name) {
            if (name === 'bluebird') return { promisifyAll: function (c) { return c; } };
            if (name === 'config') return { get: function () { return { db_engine: options.engine || 'postgres', disabled: Boolean(options.disabled) }; } };
            if (name === 'sqlanywhere') return { createConnection: function () { return new FakeClient(); } };
            if (name === 'pg') return { Client: FakeClient };
            if (name === 'pg/package.json') return { version: '8.13.1' };
            throw new Error(name);
        }
    };
    vm.runInNewContext(source, sandbox);
    await tick();
    return { client: sandbox.module.exports, clients: clients, queries: queries };
}
function query(h, sql) { return new Promise(function (resolve, reject) { h.client.exec(sql, function (err, rows) { if (err) reject(err); else resolve(rows); }); }); }
(async function () {
    var lost = Object.assign(new Error('Connection terminated unexpectedly'), { code: 'ECONNRESET' });
    var h = await harness({ queryError: lost });
    assert.strictEqual((await query(h, 'SELECT 1'))[0].ok, 1);
    assert.strictEqual(h.clients.length, 2);
    h = await harness();
    h.clients[0].emit('error', lost);
    assert.strictEqual(h.client.getStatus().enabled, false);
    await query(h, 'SELECT 1');
    assert.strictEqual(h.client.getStatus().enabled, true);
    h = await harness({ connectFailures: [true, false] });
    await query(h, 'SELECT 1');
    assert.strictEqual(h.clients.length, 2);
    h = await harness({ queryError: lost });
    await Promise.all([query(h, 'SELECT 1'), query(h, 'SELECT 2')]);
    assert.strictEqual(h.clients.length, 2, 'Concurrent failures share a reconnect');
    h = await harness({ queryError: lost });
    await assert.rejects(query(h, 'INSERT INTO test VALUES (1)'));
    assert.strictEqual(h.queries.length, 1, 'A failed write is not replayed');
    h = await harness({ disabled: true });
    await assert.rejects(query(h, 'SELECT 1'));
    assert.strictEqual(h.clients.length, 0, 'An explicitly disabled database stays disabled');
    h = await harness({ connectFailures: [true, true, true] });
    await assert.rejects(query(h, 'SELECT 1'));
    await assert.rejects(query(h, 'SELECT 1'));
    assert.strictEqual(h.clients.length, 2, 'Repeated failures respect reconnect cooldown');
    h = await harness({ queryError: Object.assign(new Error('missing table'), { code: '42P01' }) });
    await assert.rejects(query(h, 'SELECT 1'));
    assert.strictEqual(h.clients.length, 1, 'Schema errors do not trigger reconnection');
    h = await harness({ engine: 'sqlanywhere', connectFailures: [true, false] });
    assert.strictEqual(h.client.getStatus().enabled, false);
    assert(h.client.getStatus().reason.includes('Database server not found'));
    assert.strictEqual((await query(h, 'SELECT 1'))[0].ok, 1);
    assert.strictEqual(h.client.getStatus().enabled, true, 'SQL Anywhere recovers from a failed startup');
    h = await harness({ engine: 'sqlanywhere', queryError: { Code: '-308', Msg: 'Connection was terminated' } });
    assert.strictEqual((await query(h, 'SELECT 1'))[0].ok, 1);
    assert.strictEqual(h.clients.length, 2, 'SQL Anywhere reconnects after a dropped connection');
    h = await harness({ engine: 'sqlanywhere', connectFailures: [true, true, false] });
    await assert.rejects(query(h, 'SELECT 1'));
    await new Promise(function (resolve, reject) { h.client.reconnect(function (err) { if (err) reject(err); else resolve(); }); });
    assert.strictEqual(h.client.getStatus().enabled, true, 'Manual reconnect bypasses the automatic cooldown');
    console.log('OK: 11 PostgreSQL/SQL Anywhere recovery scenarios. No real database used.');
})().catch(function (err) { console.error(err); process.exitCode = 1; });
