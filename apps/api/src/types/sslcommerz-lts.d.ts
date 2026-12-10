/**
 * Minimal declarations for `sslcommerz-lts`, which ships no types. Only the
 * calls used by the payment route are described.
 */
declare module "sslcommerz-lts" {
  export interface SslCommerzInitResponse {
    GatewayPageURL?: string;
    [key: string]: unknown;
  }

  export interface SslCommerzValidationResponse {
    status?: string;
    amount?: string;
    currency?: string;
    value_a?: string;
    tran_id?: string;
    bank_tran_id?: string;
    [key: string]: unknown;
  }

  export default class SSLCommerzPayment {
    constructor(storeId?: string, storePassword?: string, isLive?: boolean);
    init(data: Record<string, unknown>): Promise<SslCommerzInitResponse>;
    validate(data: { val_id: string }): Promise<SslCommerzValidationResponse>;
  }
}
