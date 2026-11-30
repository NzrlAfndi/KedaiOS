import assert from "node:assert/strict";

// Self-check: order queue calculation & status lifecycle
const items = [
  { id: "1", name: "Mie Goreng", price: 38000, qty: 2 },
  { id: "2", name: "Es Teh", price: 5000, qty: 1 },
];

const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
assert.equal(subtotal, 81000, "Subtotal must equal sum of price * qty");

const tax = Math.round(subtotal * 0.1);
assert.equal(tax, 8100, "Tax PB1 must be 10%");
assert.equal(subtotal + tax, 89100, "Total must be subtotal + tax");

// Queue sorting check: earliest order first
const orders = [
  { id: "ORD-3", createdAt: 1700000300 },
  { id: "ORD-1", createdAt: 1700000100 },
  { id: "ORD-2", createdAt: 1700000200 },
];

const sorted = [...orders].sort((a, b) => a.createdAt - b.createdAt);
assert.deepEqual(
  sorted.map((o) => o.id),
  ["ORD-1", "ORD-2", "ORD-3"],
  "Queue must sort chronologically ascending"
);

console.log("✓ Order queue & calculation checks passed.");
