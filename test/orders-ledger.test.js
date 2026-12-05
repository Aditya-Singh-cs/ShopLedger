'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function dateDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function settlementDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 432.01,
      totalBilled: 2000,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('orders.list sorts mixed DD/MM/YYYY dates newest first by calendar date', () => {
  const result = orders.list(dateDb());
  assert.deepEqual(result.map(order => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('orders.list applies a YYYY-MM-DD from filter by calendar date', () => {
  const result = orders.list(dateDb(), { from: '2022-03-01' });
  assert.deepEqual(result.map(order => order.date), ['15/03/2022']);
});

test('orders.list applies a YYYY-MM-DD to filter by calendar date', () => {
  const result = orders.list(dateDb(), { to: '2022-01-31' });
  assert.deepEqual(result.map(order => order.date), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('normalizeDateKey makes ISO and DD/MM/YYYY dates comparable', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates Meera to ₹732.01', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'paid');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string settlement amounts are numbers and preserve Meera’s balance', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'paid');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected without mutation', () => {
  for (const amount of [0, -500]) {
    const db = settlementDb();
    const result = ledger.recordSettlement(db, 7, amount, 'upi', 'paid');
    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});

test('non-numeric settlement amounts are rejected without mutating the customer', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', 'paid');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
