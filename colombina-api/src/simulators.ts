import { randomUUID } from "node:crypto";

export type TaxDocumentKind = "GUIA" | "FACT" | "NC";

export interface FulfillmentSimulators {
  validateTaxDocument(kind: TaxDocumentKind): { validation_code: string };
  approveVirtualPayment(input: {
    invoice_id: string;
    amount: number;
  }): { payment_reference: string };
}

function reference(prefix: string) {
  return `${prefix}-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
}

export const localFulfillmentSimulators: FulfillmentSimulators = {
  validateTaxDocument(kind) {
    return { validation_code: reference(`SIM-SUNAT-${kind}`) };
  },
  approveVirtualPayment() {
    return { payment_reference: reference("SIM-PAGO") };
  },
};
