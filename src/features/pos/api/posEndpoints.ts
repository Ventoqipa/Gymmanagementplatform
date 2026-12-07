/** Rutas del POS API — ver POSAPIGateway/docs/swagger.json */

export const POS_API_PATHS = {
  health: "/health",
  products: "/products",
  product: (id: string) => `/products/${encodeURIComponent(id)}`,
  /** POST — IIS/Neubox no permite DELETE */
  productDelete: (id: string) =>
    `/products/${encodeURIComponent(id)}/delete`,
  salesCheckout: "/sales/checkout",
  salesSubscription: "/sales/subscription",
  sales: "/sales",
  salesToday: "/sales/today",
  saleSubscriptionApplied: (id: string) =>
    `/sales/${encodeURIComponent(id)}/subscription-applied`,
  subscriptions: "/subscriptions",
  subscription: (id: string) => `/subscriptions/${encodeURIComponent(id)}`,
  subscriptionCancel: (id: string) => `/subscriptions/${encodeURIComponent(id)}/cancel`,

  subscriptionCard: (id: string) => `/subscriptions/${encodeURIComponent(id)}/card`,
  directDebitRejected: "/direct-debit/rejected",
  subscriptionSync: (id: string) => `/subscriptions/${encodeURIComponent(id)}/sync`,
  subscriptionCharges: (id: string) => `/subscriptions/${encodeURIComponent(id)}/charges`, // N
  memberSubscription: (memberId: string) => `/members/${encodeURIComponent(memberId)}/subscription`,
} as const;
