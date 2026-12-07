import assert from 'node:assert/strict';
import test from 'node:test';

import TaskDB from '../src/taskDb.js';

test('incrementSessionViewCount stores unique IP addresses with SQLite syntax', (t) => {
  const taskDb = new TaskDB(':memory:');
  t.after(() => taskDb.db.close());

  taskDb.incrementSessionViewCount('session-1', { ipv4: '192.0.2.1', ipv6: '2001:db8::1' }, '/first');
  taskDb.incrementSessionViewCount('session-1', { ipv4: '192.0.2.1', ipv6: '2001:db8::2' }, '/second');
  taskDb.incrementSessionViewCount('session-1', { ipv4: '192.0.2.10' }, '/third');

  const sessionView = taskDb.db
    .prepare('SELECT view_count, ipv4_address, ipv6_address FROM session_views WHERE session_id = ?')
    .get('session-1');
  assert.deepEqual(sessionView, {
    view_count: 3,
    ipv4_address: '192.0.2.1,192.0.2.10',
    ipv6_address: '2001:db8::1,2001:db8::2'
  });

  const pageViews = taskDb.db
    .prepare('SELECT route, ipv4_address, ipv6_address FROM page_views ORDER BY id')
    .all();
  assert.deepEqual(pageViews, [
    { route: '/first', ipv4_address: '192.0.2.1', ipv6_address: '2001:db8::1' },
    { route: '/second', ipv4_address: '192.0.2.1', ipv6_address: '2001:db8::2' },
    { route: '/third', ipv4_address: '192.0.2.10', ipv6_address: '' }
  ]);
});

test('incrementSessionViewCount normalizes legacy empty array defaults', (t) => {
  const taskDb = new TaskDB(':memory:');
  t.after(() => taskDb.db.close());
  taskDb.db
    .prepare("INSERT INTO session_views (session_id, ipv4_address, ipv6_address) VALUES (?, '{}', '{}')")
    .run('legacy-session');

  taskDb.incrementSessionViewCount('legacy-session', { ipv4: '198.51.100.2' });

  const sessionView = taskDb.db
    .prepare('SELECT view_count, ipv4_address, ipv6_address FROM session_views WHERE session_id = ?')
    .get('legacy-session');
  assert.deepEqual(sessionView, {
    view_count: 1,
    ipv4_address: '198.51.100.2',
    ipv6_address: ''
  });
});
