import type {
  OrderedItem,
  OrderPageContent,
  OrderState,
} from "@buffalo/schema";

// What the order page's routes answer, read by its screens and by agents.

/** The page as the people on the project see it. */
export interface OrderPageRead {
  readonly page: {
    readonly draft: OrderPageContent;
    /** What buyers see now; null while it is closed. */
    readonly live: OrderPageContent | null;
    /** The draft differs from what buyers see, or last saw. */
    readonly changed: boolean;
    /** Where buyers open it. Null while it is closed, and for anyone but an owner. */
    readonly url: string | null;
  } | null;
  /** An owner writes the page, and so does their agent, as a draft. */
  readonly canEdit: boolean;
  /** Only an owner, in person, opens it. */
  readonly canOpen: boolean;
}

/** An order as the people on the project see it. */
export interface OrderRead {
  readonly id: string;
  /** The page's title when it was sent. */
  readonly title: string;
  readonly items: readonly OrderedItem[];
  readonly totalCents: number;
  readonly state: OrderState;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** Who sent it. Null for someone who can only read the project. */
  readonly buyer: {
    readonly name: string;
    readonly contact: string;
    readonly note: string;
  } | null;
}

/** GET /api/projects/:id/order-page */
export interface OrderPageAnswer extends OrderPageRead {
  readonly orders: readonly OrderRead[];
}

/** GET /api/order/:token */
export interface OpenPageAnswer {
  /** Null while the page takes no orders. */
  readonly open: {
    readonly projectName: string;
    readonly page: OrderPageContent;
  } | null;
}

/** GET /api/order/yours/:token: one buyer's order, and how to get and pay for it. */
export interface YourOrder {
  readonly projectName: string;
  readonly title: string;
  readonly items: readonly OrderedItem[];
  readonly totalCents: number;
  readonly name: string;
  readonly contact: string;
  readonly note: string;
  readonly state: OrderState;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly howToGet: string;
  readonly payNote: string;
  readonly payUrl: string | null;
}
