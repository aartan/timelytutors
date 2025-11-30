/* eslint-disable no-console */
/**
 * One-off repair script for the fee-split bug where platformFee/tutorNet were
 * stored in pence instead of pounds. Recomputes both from the gross amount
 * and the current commission rate — safe to run repeatedly.
 *
 *   npx tsx prisma/repair-fees.ts
 */
import { PrismaClient } from "@prisma/client";
import { getCommissionRate } from "../src/lib/services/settings";

const db = new PrismaClient();

async function main() {
  const commission = await getCommissionRate();
  const payments = await db.payment.findMany({
    where: {
      // Only rows that are clearly wrong: fee/net exceed the gross amount.
      OR: [
        { platformFee: { gt: db.payment.fields.amount } },
        { tutorNet: { gt: db.payment.fields.amount } },
      ],
    },
  });

  let fixed = 0;
  for (const p of payments) {
    const amount = Number(p.amount);
    const platformFee = Math.round(amount * commission * 100) / 100;
    const tutorNet = Math.round((amount - platformFee) * 100) / 100;
    await db.payment.update({
      where: { id: p.id },
      data: { platformFee, tutorNet },
    });
    fixed += 1;
  }

  console.log(`Repaired ${fixed} payment(s) at a ${Math.round(commission * 100)}% commission rate.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
