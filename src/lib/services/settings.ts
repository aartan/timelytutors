import { db } from "../db";

/** Platform-wide settings, e.g. commission rate. */

export const DEFAULT_COMMISSION_RATE = 0.15;

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.platformSetting.findUnique({ where: { key } });
  if (!row) return fallback;
  return row.value as T;
}

export async function setSetting(key: string, value: unknown) {
  return db.platformSetting.upsert({
    where: { key },
    create: { key, value: value as object },
    update: { value: value as object },
  });
}

export async function getCommissionRate(): Promise<number> {
  const rate = await getSetting<number>("commissionRate", DEFAULT_COMMISSION_RATE);
  if (typeof rate !== "number" || Number.isNaN(rate) || rate < 0 || rate >= 1) {
    return DEFAULT_COMMISSION_RATE;
  }
  return rate;
}

export interface FeeSplit {
  amount: number; // gross, pence
  platformFee: number; // pence
  tutorNet: number; // pence
}

export function splitFee(grossPence: number, commissionRate: number): FeeSplit {
  const platformFee = Math.round(grossPence * commissionRate);
  return { amount: grossPence, platformFee, tutorNet: grossPence - platformFee };
}
