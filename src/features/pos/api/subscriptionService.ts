import type { PosConfig } from "../config/types";
import { posGet, posPost } from "./posHttpClient";
import { POS_API_PATHS } from "./posEndpoints";

export type DirectDebitStatus =
  | "creating"
  | "pending"
  | "authorized"
  | "paused"
  | "cancelled"
  | "failed"
  | "finished";

export type DirectDebitSubscription = {
  id: string;
  memberId: string;
  payerEmail: string;
  mpPreapprovalId: string | null;
  status: DirectDebitStatus;
  amount: number;
  months: number;
  periodKey: string | null;
  nextPaymentDate: number | null;
  endDate: number | null;
  lastError: string | null;
};

export type CreateDirectDebitInput = {
  memberId: string;
  memberName: string;
  payerEmail: string;
  cardTokenId: string;
  amount: number;
  months: number;
  periodKey?: string | null;
  priceBranchFrequencyId?: number;
};

/** Configuración del POS (URL, tenant, sucursal, API key) que usa el resto de la app. */
let resolveConfig: (() => PosConfig) | null = null;

export function setDirectDebitConfig(resolver: () => PosConfig): void {
  resolveConfig = resolver;
}

function config(): PosConfig {
  if (!resolveConfig) {
    throw new Error("Domiciliación sin configurar: falta setDirectDebitConfig().");
  }
  return resolveConfig();
}

export function createDirectDebit(input: CreateDirectDebitInput) {
  return posPost<DirectDebitSubscription>(config(), POS_API_PATHS.subscriptions, input);
}

export function getDirectDebit(id: string) {
  return posGet<DirectDebitSubscription>(config(), POS_API_PATHS.subscription(id));
}

export function getMemberDirectDebit(memberId: string) {
  return posGet<DirectDebitSubscription | null>(
    config(),
    POS_API_PATHS.memberSubscription(memberId),
  );
}

export function cancelDirectDebit(id: string) {
  return posPost<DirectDebitSubscription>(config(), POS_API_PATHS.subscriptionCancel(id), {});
}

/** N: cambia la tarjeta del domiciliado (no cobra en ese momento). */
export function updateDirectDebitCard(id: string, cardTokenId: string) {
  return posPost<DirectDebitSubscription>(config(), POS_API_PATHS.subscriptionCard(id), {
    cardTokenId,
  });
}

/** N: un cobro mensual del domiciliado */
export type DirectDebitCharge = {
  id: string;
  amount: number;
  debitDate: number | null;
  /** scheduled | recycling | processed | cancelled | waiting for gateway */
  status: string;
  /** Intento actual (Mercado Pago hace hasta 4) */
  retryAttempt: number;
  nextRetryDate: number | null;
  /** approved | rejected | ... */
  paymentStatus: string | null;
  paymentDetail: string | null;
};

export type DirectDebitCharges = {
  summary: {
    quotas: number | null;
    chargedQuantity: number | null;
    semaphore: "green" | "yellow" | "red" | null;
    lastChargedDate: number | null;
  } | null;
  charges: DirectDebitCharge[];
};

export function getDirectDebitCharges(id: string) {
  return posGet<DirectDebitCharges>(config(), POS_API_PATHS.subscriptionCharges(id));
}

/** N: trae los cobros de Mercado Pago y aplica los que falten (no duplica). */
export function syncDirectDebit(id: string) {
  return posPost<unknown>(config(), POS_API_PATHS.subscriptionSync(id), {});
}

/** N: datos del cobro rechazado más reciente (para el aviso). */
export type RejectedChargeInfo = {
  date: number | null;
  /** true si Mercado Pago lo sigue reintentando */
  retrying: boolean;
  retryAttempt: number;
  nextRetryDate: number | null;
  reason: string;
};

const REJECT_REASON: Record<string, string> = {
  cc_rejected_insufficient_amount: "fondos insuficientes",
  cc_rejected_card_disabled: "tarjeta deshabilitada",
  cc_rejected_bad_filled_security_code: "código de seguridad incorrecto",
  cc_rejected_bad_filled_date: "fecha de vencimiento incorrecta",
  cc_rejected_high_risk: "rechazado por seguridad del banco",
  cc_rejected_call_for_authorize: "el banco pide autorizar el cargo",
  cc_rejected_other_reason: "rechazado por el banco",
};

/**
 * Devuelve el rechazo si el último cobro de Mercado Pago no pasó.
 * Si después entró un cobro aprobado, regresa null y el aviso se quita solo.
 */
export function findRejectedCharge(
  sub: DirectDebitSubscription | null | undefined,
  data: DirectDebitCharges | null | undefined,
): RejectedChargeInfo | null {
  if (!sub || sub.status === "cancelled" || sub.status === "finished") return null;

  // Los "scheduled" son cobros futuros: todavía no se intentan.
  const tried = (data?.charges ?? []).filter((c) => c.status !== "scheduled");
  if (tried.length === 0) return null;

  const last = [...tried].sort((a, b) => (b.debitDate ?? 0) - (a.debitDate ?? 0))[0];
  if (last.paymentStatus === "approved") return null;
  if (last.paymentStatus !== "rejected" && last.status !== "recycling") return null;

  return {
    date: last.debitDate,
    retrying: last.status === "recycling",
    retryAttempt: last.retryAttempt ?? 0,
    nextRetryDate: last.nextRetryDate,
    reason: REJECT_REASON[last.paymentDetail ?? ""] ?? "rechazado por el banco",
  };
}

/** Fecha en dd/mm/aaaa a partir de milisegundos. */
export function formatChargeDate(ms: number | null | undefined): string {
  if (!ms) return "";
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("es-MX");
}
