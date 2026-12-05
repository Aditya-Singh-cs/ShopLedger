'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', hsn: '1006', price: 10, stock, reserved };
}

function routeOrderItem(p, qty) {
  // Match the item object constructed in routes/orders.js.
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('FIXED BEHAVIOUR: check allows buying the last sellable unit (qty 1)', () => {
  const p = product(1);
  assert.deepEqual(inventory.check([p], [routeOrderItem(p, 1)]), { ok: true });
});

test('FIXED BEHAVIOUR: check rejects qty 2 when sellable stock is 1', () => {
  const p = product(1);
  assert.equal(inventory.check([p], [routeOrderItem(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: check allows qty 0 when sellable stock is 1', () => {
  const p = product(1);
  assert.deepEqual(inventory.check([p], [routeOrderItem(p, 0)]), { ok: true });
});

test('FIXED BEHAVIOUR: stock 4 reserved 3 allows its one sellable unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [routeOrderItem(p, 1)]).ok, true);
});

test('FIXED BEHAVIOUR: reserve then cancel restores stock exactly once', () => {
  const p = product(5, 2);
  const item = routeOrderItem(p, 2);
  const db = {
    products: [p],
    orders: [{ id: 41, status: 'pending', paymentMode: 'cash', items: [item], total: 20 }]
  };
  const before = { stock: p.stock, reserved: p.reserved };

  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 41, 'test cancellation');
  const afterCancel = { stock: p.stock, reserved: p.reserved };
  const duplicate = orders.cancel(db, 41, 'duplicate cancellation');
  const afterDuplicateCancel = { stock: p.stock, reserved: p.reserved };

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual({ before, afterReserve, afterCancel, afterDuplicateCancel }, {
    before: { stock: 5, reserved: 2 },
    afterReserve: { stock: 3, reserved: 2 },
    afterCancel: { stock: 5, reserved: 2 },
    afterDuplicateCancel: { stock: 5, reserved: 2 }
  });
  assert.equal(duplicate.ok, false);
});
