'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

test('invoice GST breakdown matches checkout HSN rates', function () {
  const items = [{
    id: 1,
    name: 'Rice',
    sku: 'RICE-1',
    hsn: '1006',
    price: 100,
    qty: 2
  }];
  const billed = pricing.computeTotals(items, '');
  const invoiceFigures = invoice.computeInvoiceFigures({
    items: items,
    coupon: '',
    total: billed.total
  });

  assert.deepEqual(
    { subtotal: billed.subtotal, tax: billed.tax, cgst: billed.cgst, sgst: billed.sgst, total: billed.total },
    { subtotal: 200, tax: 10, cgst: 5, sgst: 5, total: 210 }
  );
  assert.deepEqual(
    {
      subtotal: invoiceFigures.subtotal,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      lineGstPercent: invoiceFigures.rows[0].gstPercent,
      lineTax: invoiceFigures.rows[0].lineTax
    },
    { subtotal: billed.subtotal, tax: billed.tax, cgst: billed.cgst, sgst: billed.sgst, total: billed.total, lineGstPercent: 5, lineTax: 10 }
  );
});

test('invoice applies the same coupon discount before GST as checkout', function () {
  const items = [{
    id: 2,
    name: 'Rice',
    sku: 'RICE-2',
    hsn: '1006',
    price: 600,
    qty: 1
  }];
  const billed = pricing.computeTotals(items, 'SAVE10');
  const invoiceFigures = invoice.computeInvoiceFigures({
    items: items,
    coupon: 'SAVE10',
    total: billed.total
  });

  assert.deepEqual(
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total },
    { subtotal: 600, discount: 60, tax: 27, total: 567 }
  );
  assert.deepEqual(
    {
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total
    },
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, cgst: billed.cgst, sgst: billed.sgst, total: billed.total }
  );
});

test('rendered invoice shows the billed total without a reconciliation warning', function () {
  const html = invoice.render({
    id: 3,
    date: '2026-11-29',
    customer: 'In-memory customer',
    paymentMode: 'cash',
    coupon: 'SAVE10',
    items: [{ name: 'Rice', sku: 'RICE-3', hsn: '1006', price: 600, qty: 1 }],
    total: 567
  });

  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">[^<]*27\.00/);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td class="r"[^>]*>-?[^<]*60\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">[^<]*567\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
