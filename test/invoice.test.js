'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

const orders = [
  {
    id: 1001,
    coupon: '',
    items: [
      item('Rice', 100, 1, '1006', 5),
      item('Ghee', 100, 1, '0405', 12)
    ],
    expectedInvoice: { subtotal: 200, discount: 0, tax: 17, cgst: 8.5, sgst: 8.5, total: 217 },
    expectedRows: [
      { gstPercent: 5, line: 100, lineTax: 5 },
      { gstPercent: 12, line: 100, lineTax: 12 }
    ],
    expectedPricing: { subtotal: 200, discount: 0, tax: 17, total: 217 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      item('Rice', 600, 1, '1006', 5),
      item('Ghee', 400, 1, '0405', 12)
    ],
    expectedInvoice: { subtotal: 1000, discount: 100, tax: 70.2, cgst: 35.1, sgst: 35.1, total: 970.2 },
    expectedRows: [
      { gstPercent: 5, line: 600, lineTax: 27 },
      { gstPercent: 12, line: 400, lineTax: 43.2 }
    ],
    expectedPricing: { subtotal: 1000, discount: 100, tax: 70.2, total: 970.2 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [item('Bulk rice', 2240, 1, '1006', 5)],
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    expectedRows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }],
    expectedPricing: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      item('Tea', 300, 1, '0902', 18),
      item('Coffee', 200, 1, '0901', 18)
    ],
    expectedInvoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    expectedRows: [
      { gstPercent: 18, line: 300, lineTax: 54 },
      { gstPercent: 18, line: 200, lineTax: 36 }
    ],
    expectedPricing: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const order of orders) {
  test(`${order.id === 1002 || order.id === 1004 ? 'FIXED BEHAVIOUR' : 'CURRENT BEHAVIOUR'}: invoice for #${order.id} (${order.coupon || 'no coupon'})`, () => {
    const invoiceResult = invoice.computeInvoiceFigures(order);
    const pricingResult = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual({
      subtotal: invoiceResult.subtotal,
      discount: invoiceResult.discount,
      tax: invoiceResult.tax,
      cgst: invoiceResult.cgst,
      sgst: invoiceResult.sgst,
      total: invoiceResult.total
    }, order.expectedInvoice);
    assert.deepEqual(invoiceResult.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax })), order.expectedRows);
    assert.deepEqual({
      subtotal: pricingResult.subtotal,
      discount: pricingResult.discount,
      tax: pricingResult.tax,
      total: pricingResult.total
    }, order.expectedPricing);
  });
}



test('invoice matches checkout for SAVE10 and its cap', () => {
  for (const order of orders.filter(({ id }) => id === 1002 || id === 1004)) {
    const invoiceResult = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual({
      subtotal: invoiceResult.subtotal,
      discount: invoiceResult.discount,
      tax: invoiceResult.tax,
      cgst: invoiceResult.cgst,
      sgst: invoiceResult.sgst,
      total: invoiceResult.total
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    });
    assert.deepEqual(invoiceResult.rows.map(row => row.lineTax), checkout.lines.map(line => line.tax));
  }
});



