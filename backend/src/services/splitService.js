import ApiError from '../utils/ApiError.js';

/**
 * Validates that an array of user IDs or objects contain no duplicates
 * and belong to the active group members list.
 */
export function validateGroupMembership(userIds, group) {
  const memberSet = new Set(
    group.members.map((m) => (m.user?._id || m.user).toString())
  );

  const seen = new Set();
  for (const rawId of userIds) {
    const idStr = (rawId?._id || rawId?.user?._id || rawId?.user || rawId).toString();
    if (!memberSet.has(idStr)) {
      throw new ApiError(
        400,
        `User ${idStr} is not an active member of this group.`
      );
    }
    if (seen.has(idStr)) {
      throw new ApiError(400, `Duplicate participant detected in expense split: ${idStr}`);
    }
    seen.add(idStr);
  }
}

/**
 * Calculates and validates splits using pure integer paise arithmetic.
 * Ensures the sum of splits EXACTLY equals amountPaise with zero penny leakage.
 *
 * @param {Object} options
 * @param {number} options.amountPaise Total expense amount in paise
 * @param {string} options.splitType 'EQUAL' | 'EXACT' | 'PERCENT'
 * @param {Array} options.participants Array of user IDs (for EQUAL) or split objects
 * @param {Object} options.group Group document
 * @returns {Array<{ user: string, owedPaise: number, percent: number }>}
 */
export function calculateSplits({ amountPaise, splitType, participants = [], group }) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new ApiError(400, 'Expense amount must be a positive integer in paise.');
  }

  if (!participants || participants.length === 0) {
    throw new ApiError(400, 'At least one participant must be included in the split.');
  }

  // --- 1. EQUAL SPLIT ---
  if (splitType === 'EQUAL') {
    // Extract user IDs
    const userIds = participants.map((p) =>
      (p?.user?._id || p?.user || p?._id || p).toString()
    );

    validateGroupMembership(userIds, group);

    const count = userIds.length;
    const basePaise = Math.floor(amountPaise / count);
    const remainder = amountPaise - basePaise * count;

    // Sort deterministically by user ID string to guarantee stable, predictable remainder allocation
    const sortedUserIds = [...userIds].sort();

    const splits = sortedUserIds.map((userId, index) => {
      // Allocate 1 extra paisa to the first `remainder` participants
      const owedPaise = index < remainder ? basePaise + 1 : basePaise;
      const percent = Number(((owedPaise / amountPaise) * 100).toFixed(2));

      return {
        user: userId,
        owedPaise,
        percent,
      };
    });

    // Integrity check
    const sumPaise = splits.reduce((acc, s) => acc + s.owedPaise, 0);
    if (sumPaise !== amountPaise) {
      throw new ApiError(500, 'Internal integrity failure: split sum does not match total.');
    }

    return splits;
  }

  // --- 2. EXACT SPLIT ---
  if (splitType === 'EXACT') {
    const userIds = participants.map((p) =>
      (p?.user?._id || p?.user || p?._id || p).toString()
    );
    validateGroupMembership(userIds, group);

    let sumPaise = 0;
    const splits = participants.map((p) => {
      const userId = (p?.user?._id || p?.user || p?._id || p).toString();
      const owedPaise = p.owedPaise;

      if (!Number.isInteger(owedPaise) || owedPaise < 0) {
        throw new ApiError(
          400,
          `Owed amount for user ${userId} must be a non-negative integer in paise.`
        );
      }

      sumPaise += owedPaise;
      const percent = Number(((owedPaise / amountPaise) * 100).toFixed(2));

      return {
        user: userId,
        owedPaise,
        percent,
      };
    });

    if (sumPaise !== amountPaise) {
      throw new ApiError(
        400,
        `Total split amounts (${sumPaise} paise) must exactly equal total expense amount (${amountPaise} paise).`
      );
    }

    return splits;
  }

  // --- 3. PERCENT SPLIT ---
  if (splitType === 'PERCENT') {
    const userIds = participants.map((p) =>
      (p?.user?._id || p?.user || p?._id || p).toString()
    );
    validateGroupMembership(userIds, group);

    let totalPercent = 0;
    for (const p of participants) {
      const pct = Number(p.percent);
      if (isNaN(pct) || pct <= 0) {
        throw new ApiError(400, 'Each participant percentage must be greater than 0%.');
      }
      totalPercent += pct;
    }

    // Allow float rounding tolerance within 0.01%
    if (Math.abs(totalPercent - 100) > 0.01) {
      throw new ApiError(
        400,
        `Total percentages must sum to 100%. Current sum: ${totalPercent.toFixed(2)}%.`
      );
    }

    // Step A: Calculate integer base paise and fractional residuals
    let sumBasePaise = 0;
    const items = participants.map((p) => {
      const userId = (p?.user?._id || p?.user || p?._id || p).toString();
      const pct = Number(p.percent);
      const rawPaise = (amountPaise * pct) / 100;
      const basePaise = Math.floor(rawPaise);
      const fraction = rawPaise - basePaise;

      sumBasePaise += basePaise;

      return {
        user: userId,
        percent: pct,
        basePaise,
        fraction,
      };
    });

    const remainder = amountPaise - sumBasePaise;

    // Step B: Sort items by fractional part descending (break ties by user ID string)
    items.sort((a, b) => {
      if (Math.abs(b.fraction - a.fraction) > 1e-9) {
        return b.fraction - a.fraction;
      }
      return a.user.localeCompare(b.user);
    });

    // Step C: Distribute 1 extra paisa to top `remainder` items
    const splits = items.map((item, index) => {
      const extra = index < remainder ? 1 : 0;
      const owedPaise = item.basePaise + extra;

      return {
        user: item.user,
        owedPaise,
        percent: item.percent,
      };
    });

    // Final integrity validation
    const sumPaise = splits.reduce((acc, s) => acc + s.owedPaise, 0);
    if (sumPaise !== amountPaise) {
      throw new ApiError(500, 'Internal percentage split allocation mismatch.');
    }

    return splits;
  }

  throw new ApiError(400, `Unsupported split type: ${splitType}`);
}

