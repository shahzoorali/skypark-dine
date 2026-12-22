/** A table's dine-in session: every round ordered until the table is closed. */
export interface TableSession {
  /** Our id for the session; sent to PetPooja as parent_order_id. */
  id: string;
  table: string;
  openedAt: string;
  status: 'open' | 'bill_requested' | 'billed' | 'paid' | 'closed';
  /** PetPooja's own id for the session, learnt from callbacks. */
  petpoojaParentId?: string;
  kots: Kot[];
  bill?: Bill;
  /** One per person when the bill is split; a single entry when paid in full. */
  payments?: Payment[];
  /** Whether PetPooja has been told the bill is paid (bill_settlement). */
  settled?: boolean;
  settleError?: string;
  closedAt?: string;
  /** The phone paying right now: others wait until it finishes or this runs out. */
  payLock?: { by: string; until: string };
  /** Ordering mode when the table opened; 'mock' tables never reached the kitchen. */
  mode?: OrderingMode;
}

export type KotStatus = 'sending' | 'sent' | 'accepted' | 'rejected' | 'cancelled' | 'failed';

/** One round of ordering: a Kitchen Order Ticket. */
export interface Kot {
  /** Our id; sent as kot.unique_id. */
  id: string;
  /** PetPooja's KOT id (order_id in its responses and callbacks). */
  petpoojaOrderId?: string;
  createdAt: string;
  status: KotStatus;
  /** Rejection / cancellation / failure reason, when PetPooja gives one. */
  reason?: string;
  /** 'pos' when staff added it at the till rather than the guest in the app. */
  source: 'app' | 'pos';
  items: KotItem[];
}

export interface KotItem {
  id: string;
  name: string;
  quantity: number;
  /** Unit price in rupees, from the menu at the time of ordering. */
  price: number;
  notes?: string;
  diet?: string;
}

export interface Bill {
  invoiceId: string;
  url?: string;
  itemTotal: number;
  discountTotal: number;
  total: number;
  charges: { type: string; amount: number }[];
  taxes: { type: string; percent?: number; amount: number }[];
  /** Every item on the till's bill, including ones staff added on the POS or waiter app. */
  items?: KotItem[];
  receivedAt: string;
}

export interface Payment {
  /** Razorpay order id (or SIM-… in test mode without Razorpay keys). */
  orderId: string;
  paymentId?: string;
  /** Amount in paise. */
  amount: number;
  status: 'created' | 'paid';
  paidAt?: string;
  /** Guest cookie id of whoever started this payment, for loyalty credit. Never sent to the browser. */
  guestId?: string;
  /** Private code of the phone that paid, so it can put this payment on a loyalty card after signing in. Never sent to the browser. */
  claim?: string;
  /** Already on someone's loyalty card. */
  credited?: boolean;
}

/** What the browser is allowed to see about a table. */
export interface SessionView {
  enabled: boolean;
  mode: OrderingMode;
  table?: string;
  session?: Omit<TableSession, 'id' | 'petpoojaParentId' | 'payLock'>;
  /** A phone is paying now: which one (its random payer id) and for how much longer at most. */
  paying?: { by: string; ms: number };
  /** How the bill can be paid in the app: 'razorpay', 'simulate' (test mode, no keys) or 'none'. */
  pay?: 'razorpay' | 'simulate' | 'none';
  /** Where this phone listens for live changes to the table (AppSync Events). */
  live?: { url: string; host: string; key: string; channel: string };
  /** The link has no valid table code and codes are required: scan the QR. */
  locked?: boolean;
}

export type OrderingMode = 'off' | 'mock' | 'live';
