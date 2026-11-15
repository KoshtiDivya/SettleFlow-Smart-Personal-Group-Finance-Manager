import { formatCurrency, rupeesToPaise, paiseToRupees } from './src/lib/formatCurrency.js';
import { groupExpenseApi } from './src/api/groupExpenseApi.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('\n=============================================================');
console.log('🧪 SettleFlow Step 9B: Frontend Unit & Integration Tests');
console.log('=============================================================\n');

let passed = 0;
let failed = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${testName} ${details ? '- ' + details : ''}`);
    failed++;
  }
}

// 1. Currency & Financial Precision Tests
console.log('--- 1. Currency & Integer Paise Precision ---');

assert(
  formatCurrency(100000).includes('1,000.00'),
  '1A. formatCurrency(100000) formats 100000 paise to ₹1,000.00'
);

assert(
  formatCurrency(33333).includes('333.33'),
  '1B. formatCurrency(33333) formats 33333 paise to ₹333.33'
);

assert(
  formatCurrency(0).includes('0.00'),
  '1C. formatCurrency(0) formats 0 paise to ₹0.00'
);

assert(
  formatCurrency(-50000).includes('500.00'),
  '1D. formatCurrency(-50000) formats negative paise accurately'
);

// Floating point multiplication prevention in rupeesToPaise
assert(
  rupeesToPaise('1000') === 100000,
  '1E. rupeesToPaise("1000") returns exact integer 100000 paise'
);

assert(
  rupeesToPaise('1000.50') === 100050,
  '1F. rupeesToPaise("1000.50") returns exact integer 100050 paise'
);

assert(
  rupeesToPaise('1000.5') === 100050,
  '1G. rupeesToPaise("1000.5") returns exact integer 100050 paise'
);

assert(
  rupeesToPaise('29.99') === 2999,
  '1H. rupeesToPaise("29.99") avoids float multiplication error and gives exact 2999'
);

assert(
  rupeesToPaise('0.05') === 5,
  '1I. rupeesToPaise("0.05") returns 5 paise'
);

assert(
  rupeesToPaise('0.5') === 50,
  '1J. rupeesToPaise("0.5") returns 50 paise'
);

assert(
  rupeesToPaise('') === 0 && rupeesToPaise(null) === 0 && rupeesToPaise(undefined) === 0,
  '1K. rupeesToPaise handles empty/null inputs gracefully with 0'
);

assert(
  paiseToRupees(100000) === '1000.00',
  '1L. paiseToRupees(100000) returns "1000.00"'
);

assert(
  paiseToRupees(100000, true) === '1000',
  '1M. paiseToRupees(100000, true) trims trailing zeroes to "1000"'
);

assert(
  paiseToRupees(33333) === '333.33',
  '1N. paiseToRupees(33333) returns "333.33"'
);

assert(
  paiseToRupees(5) === '0.05',
  '1O. paiseToRupees(5) returns "0.05"'
);

// 2. API Service Interface Verification
console.log('\n--- 2. groupExpenseApi Interface Verification ---');

assert(
  typeof groupExpenseApi.getGroupExpenses === 'function' &&
  typeof groupExpenseApi.getExpenseById === 'function' &&
  typeof groupExpenseApi.createExpense === 'function' &&
  typeof groupExpenseApi.updateExpense === 'function' &&
  typeof groupExpenseApi.deleteExpense === 'function',
  '2A. groupExpenseApi implements full Expense CRUD operations'
);

assert(
  typeof groupExpenseApi.getGroupBalances === 'function' &&
  typeof groupExpenseApi.getBalanceSummary === 'function' &&
  typeof groupExpenseApi.getMemberBalance === 'function',
  '2B. groupExpenseApi implements all Balance & Debt query operations'
);

assert(
  typeof groupExpenseApi.recordSettlement === 'function' &&
  typeof groupExpenseApi.getGroupSettlements === 'function' &&
  typeof groupExpenseApi.getSettlementById === 'function' &&
  typeof groupExpenseApi.reverseSettlement === 'function',
  '2C. groupExpenseApi implements full Settlement recording & reversal operations'
);

// 3. Component Files Existence Verification
console.log('\n--- 3. UI Component Files Existence ---');

const expectedFiles = [
  'src/components/groups/ExpenseModal.jsx',
  'src/components/groups/ExpenseDetailsModal.jsx',
  'src/components/groups/GroupExpenses.jsx',
  'src/components/groups/GroupBalances.jsx',
  'src/components/groups/DebtSummary.jsx',
  'src/components/groups/SettlementModal.jsx',
  'src/components/groups/GroupSettlements.jsx',
  'src/pages/groups/GroupDetailsPage.jsx',
];

for (const relPath of expectedFiles) {
  const fullPath = path.join(__dirname, relPath);
  const exists = fs.existsSync(fullPath);
  assert(exists, `3. Component exists: ${relPath}`);
}

// 4. Production Build Verification
console.log('\n--- 4. Production Build Verification ---');
const distIndexPath = path.join(__dirname, 'dist', 'index.html');
assert(fs.existsSync(distIndexPath), '4A. dist/index.html generated');

const distAssetsPath = path.join(__dirname, 'dist', 'assets');
assert(
  fs.existsSync(distAssetsPath) && fs.readdirSync(distAssetsPath).some((f) => f.endsWith('.js')),
  '4B. dist/assets contains production JavaScript bundle'
);

console.log('\n=============================================================');
console.log(`📊 Step 9B Test Results: ${passed} Passed, ${failed} Failed`);
console.log('=============================================================\n');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
