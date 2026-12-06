import { isValidAbaRouting, isValidClabe } from "@/lib/checkout/validators";
import type { BankDetails } from "./types";

export type BankDetailsResult = { details?: BankDetails; valid: boolean };
export type BankEnv = Partial<Record<
  | "BANK_MXN_BENEFICIARY" | "BANK_MXN_BANK" | "BANK_MXN_CLABE"
  | "BANK_USD_BENEFICIARY" | "BANK_USD_BANK" | "BANK_USD_ROUTING" | "BANK_USD_ACCOUNT" | "BANK_USD_SWIFT" | "BANK_USD_BENEFICIARY_ADDRESS",
  string
>>;

export function getBankDetails(env: BankEnv): BankDetailsResult {
  const details: BankDetails = {};
  let valid = true;
  const mxnFields = [env.BANK_MXN_BENEFICIARY, env.BANK_MXN_BANK, env.BANK_MXN_CLABE];
  if (mxnFields.some(Boolean)) {
    if (!mxnFields.every(Boolean) || !isValidClabe(env.BANK_MXN_CLABE ?? "")) valid = false;
    else details.MXN = { beneficiary: env.BANK_MXN_BENEFICIARY!, bank: env.BANK_MXN_BANK!, clabe: env.BANK_MXN_CLABE! };
  }
  const usdFields = [env.BANK_USD_BENEFICIARY, env.BANK_USD_BANK, env.BANK_USD_ROUTING, env.BANK_USD_ACCOUNT];
  if (usdFields.some(Boolean)) {
    if (!usdFields.every(Boolean) || !isValidAbaRouting(env.BANK_USD_ROUTING ?? "")) valid = false;
    else details.USD = {
      beneficiary: env.BANK_USD_BENEFICIARY!, bank: env.BANK_USD_BANK!, routing: env.BANK_USD_ROUTING!, account: env.BANK_USD_ACCOUNT!,
      ...(env.BANK_USD_SWIFT ? { swift: env.BANK_USD_SWIFT } : {}),
      ...(env.BANK_USD_BENEFICIARY_ADDRESS ? { beneficiaryAddress: env.BANK_USD_BENEFICIARY_ADDRESS } : {}),
    };
  }
  if (!Object.keys(details).length && [env.BANK_MXN_BENEFICIARY, env.BANK_MXN_BANK, env.BANK_MXN_CLABE, env.BANK_USD_BENEFICIARY, env.BANK_USD_BANK, env.BANK_USD_ROUTING, env.BANK_USD_ACCOUNT].some(Boolean)) valid = false;
  return { ...(valid && Object.keys(details).length ? { details } : {}), valid };
}
