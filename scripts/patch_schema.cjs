const fs = require('fs');
let code = fs.readFileSync('src/db/schema.ts', 'utf8');

// 1. Update supplierInfo in Product to include minOrderQty
code = code.replace(
`  supplierInfo?: {
    name: string;
    contactPhone?: string;
    contactEmail?: string;
    leadTimeDays: number;
    lastRestockDate?: string;
  };`,
`  supplierInfo?: {
    name: string;
    contactPhone?: string;
    contactEmail?: string;
    leadTimeDays: number;
    minOrderQty?: number;
    lastRestockDate?: string;
  };`
);

// 2. Update Order to include updatedAt and rich cancellationDetails
code = code.replace(
`  cancellationDetails?: {
    reason: string;
    cancelledAt: string;
    cancelledBy: "CUSTOMER" | "SELLER" | "SYSTEM" | "FRAUD_ENGINE";
    refundStatus: "PENDING" | "REFUNDED" | "STORE_CREDIT" | "NOT_APPLICABLE";
    refundAmount?: number;
    refundTransactionId?: string;
    restocked: boolean;
    restockedAt?: string;
    notes?: string;
  };
  createdAt: string;
}`,
`  cancellationDetails?: {
    reason: string;
    customReason?: string;
    cancelledAt: string;
    cancelledBy: "CUSTOMER" | "SELLER" | "SYSTEM" | "FRAUD_ENGINE";
    refundStatus: "PENDING" | "INITIATED" | "COMPLETED" | "REFUNDED" | "STORE_CREDIT" | "CREDITED_TO_WALLET" | "NOT_APPLICABLE";
    refundAmount?: number;
    refundMode?: string;
    refundReference?: string;
    refundTransactionId?: string;
    restocked: boolean;
    restockedAt?: string;
    customerNotified?: boolean;
    notes?: string;
  };
  createdAt: string;
  updatedAt?: string;
}`
);

// 3. Update CancelOrderPayload
code = code.replace(
`export interface CancelOrderPayload {
  orderId: string;
  reason: string;
  cancelledBy?: "CUSTOMER" | "SELLER" | "SYSTEM" | "FRAUD_ENGINE";
  refundMode?: "UPI" | "WALLET" | "BANK_TRANSFER" | "ORIGINAL_PAYMENT" | "NONE";
  autoRestock?: boolean;
  notifyCustomer?: boolean;
  notes?: string;
}`,
`export interface CancelOrderPayload {
  orderId: string;
  reason: string;
  customReason?: string;
  cancelledBy?: "CUSTOMER" | "SELLER" | "SYSTEM" | "FRAUD_ENGINE";
  refundMode?: any;
  refundAmount?: number;
  autoRestock?: boolean;
  notifyCustomer?: boolean;
  notes?: string;
}`
);

fs.writeFileSync('src/db/schema.ts', code, 'utf8');
console.log('Successfully updated src/db/schema.ts');

