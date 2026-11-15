import ApiError from '../utils/ApiError.js';

/**
 * Calculates accurate group member balances from raw expense and settlement documents.
 * Internal precision is strictly integer paise.
 *
 * Balance Formula:
 * netBalance = (totalPaidPaise - totalOwedPaise) + settledPaidPaise - settledReceivedPaise
 *
 * - netBalance > 0: Member is owed money (Creditor)
 * - netBalance < 0: Member owes money (Debtor)
 * - netBalance === 0: Member is settled
 *
 * Mathematical Invariant:
 * The sum of all net balances across the group ALWAYS equals zero.
 *
 * @param {Object} group Populated group document with members
 * @param {Array} expenses Array of active (non-deleted) expense documents
 * @param {Array} settlements Array of active (non-reversed) settlement documents
 * @returns {Object} Comprehensive balance calculation result
 */
export function calculateGroupBalances(group, expenses = [], settlements = []) {
  if (!group || !Array.isArray(group.members)) {
    throw new ApiError(400, 'Invalid group object provided for balance calculation.');
  }

  // Initialize map of all group members
  const memberMap = new Map();

  for (const m of group.members) {
    const userObj = m.user?._id ? m.user : { _id: m.user };
    const userIdStr = userObj._id.toString();

    memberMap.set(userIdStr, {
      user: {
        _id: userObj._id,
        name: userObj.name || 'Member',
        email: userObj.email || '',
        avatarUrl: userObj.avatarUrl || '',
        upiId: userObj.upiId || '',
      },
      role: m.role || 'member',
      totalPaidPaise: 0,
      totalOwedPaise: 0,
      settledPaidPaise: 0,
      settledReceivedPaise: 0,
      netBalancePaise: 0,
      amountToReceive: 0,
      amountToPay: 0,
      status: 'SETTLED', // 'OWED' | 'OWES' | 'SETTLED'
    });
  }

  // 1. Process Expenses
  let totalGroupSpendingPaise = 0;

  for (const expense of expenses) {
    if (expense.isDeleted) continue;

    totalGroupSpendingPaise += expense.amountPaise;
    const payerIdStr = (expense.paidBy?._id || expense.paidBy).toString();

    // Credit payer for the total amount paid
    if (memberMap.has(payerIdStr)) {
      memberMap.get(payerIdStr).totalPaidPaise += expense.amountPaise;
    }

    // Debit each split participant for their share
    for (const split of expense.splits) {
      const participantIdStr = (split.user?._id || split.user).toString();
      if (memberMap.has(participantIdStr)) {
        memberMap.get(participantIdStr).totalOwedPaise += split.owedPaise;
      }
    }
  }

  // 2. Process Settlements
  let totalSettledPaise = 0;

  for (const settlement of settlements) {
    if (settlement.isReversed) continue;

    totalSettledPaise += settlement.amountPaise;
    const payerIdStr = (settlement.payerId?._id || settlement.payerId).toString();
    const payeeIdStr = (settlement.payeeId?._id || settlement.payeeId).toString();

    // Payer sent money -> pays off debt -> increases net balance (+amount)
    if (memberMap.has(payerIdStr)) {
      memberMap.get(payerIdStr).settledPaidPaise += settlement.amountPaise;
    }

    // Payee received money -> claims credit -> reduces net balance (-amount)
    if (memberMap.has(payeeIdStr)) {
      memberMap.get(payeeIdStr).settledReceivedPaise += settlement.amountPaise;
    }
  }

  // 3. Compute Net Balances
  const memberBalances = [];
  let sumNetBalances = 0;

  for (const [, member] of memberMap) {
    const net =
      member.totalPaidPaise -
      member.totalOwedPaise +
      member.settledPaidPaise -
      member.settledReceivedPaise;

    member.netBalancePaise = net;
    sumNetBalances += net;

    if (net > 0) {
      member.amountToReceive = net;
      member.amountToPay = 0;
      member.status = 'OWED';
    } else if (net < 0) {
      member.amountToReceive = 0;
      member.amountToPay = Math.abs(net);
      member.status = 'OWES';
    } else {
      member.amountToReceive = 0;
      member.amountToPay = 0;
      member.status = 'SETTLED';
    }

    memberBalances.push(member);
  }

  // Verify the zero-sum invariant
  if (sumNetBalances !== 0) {
    throw new ApiError(
      500,
      `Balance calculation anomaly: net sum is ${sumNetBalances} paise instead of 0.`
    );
  }

  return {
    memberBalances,
    totalGroupSpendingPaise,
    totalSettledPaise,
    activeExpenseCount: expenses.filter((e) => !e.isDeleted).length,
    settlementCount: settlements.filter((s) => !s.isReversed).length,
  };
}

/**
 * Greedy Min-Cash-Flow Debt Simplification Algorithm
 *
 * Reduces N-to-N debts into the minimum practical directed payment transactions.
 * Preserves exact net balance equality for every single participant.
 *
 * @param {Array} memberBalances Array of member balances from calculateGroupBalances
 * @returns {Array<{ from: Object, to: Object, amountPaise: number }>}
 */
export function simplifyDebts(memberBalances = []) {
  // Extract Creditors (owed money > 0) and Debtors (owes money < 0)
  const creditors = [];
  const debtors = [];

  for (const m of memberBalances) {
    if (m.netBalancePaise > 0) {
      creditors.push({
        user: m.user,
        amount: m.netBalancePaise,
      });
    } else if (m.netBalancePaise < 0) {
      debtors.push({
        user: m.user,
        amount: Math.abs(m.netBalancePaise),
      });
    }
  }

  // Sort descending by amount to minimize transaction count; break ties deterministically
  const sortFn = (a, b) => {
    if (b.amount !== a.amount) {
      return b.amount - a.amount;
    }
    return a.user._id.toString().localeCompare(b.user._id.toString());
  };

  creditors.sort(sortFn);
  debtors.sort(sortFn);

  const transactions = [];

  let cIdx = 0;
  let dIdx = 0;

  while (cIdx < creditors.length && dIdx < debtors.length) {
    const creditor = creditors[cIdx];
    const debtor = debtors[dIdx];

    const transferPaise = Math.min(creditor.amount, debtor.amount);

    if (transferPaise > 0) {
      transactions.push({
        from: debtor.user,
        to: creditor.user,
        amountPaise: transferPaise,
      });

      creditor.amount -= transferPaise;
      debtor.amount -= transferPaise;
    }

    if (creditor.amount === 0) {
      cIdx++;
    }
    if (debtor.amount === 0) {
      dIdx++;
    }
  }

  return transactions;
}

