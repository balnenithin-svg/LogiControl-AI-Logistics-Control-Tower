import assert from 'node:assert/strict';
import {
  isPersonalShipmentInquiry,
  shouldRedirectPersonalShipmentInquiry
} from '../src/services/rag/operationsQueryGuard.ts';

const rejectedQuestions = [
  'Why is my shipment delayed?',
  'Where is my shipment?',
  'When will my package arrive?',
  'What is the status of my order?',
  "Why hasn't my delivery arrived?"
];

for (const question of rejectedQuestions) {
  assert.equal(isPersonalShipmentInquiry(question), true, `Should identify personal inquiry: ${question}`);
  assert.equal(shouldRedirectPersonalShipmentInquiry('operations', question), true);
  assert.equal(shouldRedirectPersonalShipmentInquiry('customer_support', question), false);
}

const allowedQuestions = [
  'Which shipments are delayed?',
  'What are the major causes of delivery delays?',
  'Which destinations have the highest delay rates?',
  'What operational actions can reduce delivery delays?',
  'Which shipments require investigation?'
];

for (const question of allowedQuestions) {
  assert.equal(isPersonalShipmentInquiry(question), false, `Should allow internal operations question: ${question}`);
  assert.equal(shouldRedirectPersonalShipmentInquiry('operations', question), false);
}

assert.equal(shouldRedirectPersonalShipmentInquiry('admin', rejectedQuestions[0]), false);
assert.equal(shouldRedirectPersonalShipmentInquiry('dispatcher', rejectedQuestions[0]), false);
assert.equal(shouldRedirectPersonalShipmentInquiry('customer_support', rejectedQuestions[0]), false);

console.log(`Operations assistant guard passed: ${rejectedQuestions.length} personal inquiries rejected for Operations; ${allowedQuestions.length} internal questions allowed; other-role behavior preserved.`);
