/**
 * What the instant estimate can say, shared by the server and the browser.
 *
 * The model only picks from these lists and from the order catalogue. It never
 * writes a price or a sentence a visitor sees, so no text or photo can make the
 * site promise something we don't.
 */
export const MAX_LINES = 8;
export const MAX_ESTIMATE_TEXT = 1000;

/** Work we have no price for, and what we tell the customer about it. */
export const outsideWork = {
  electrical: {
    title: "Electrical work",
    note: "Ontario requires a licensed electrical contractor for this, so it isn't something we can do.",
  },
  gas: {
    title: "Gas work",
    note: "This needs a licensed gas technician, so it isn't something we can do.",
  },
  plumbing: {
    title: "Plumbing",
    note: "Not on our price list. Contact us and we'll tell you if we can help.",
  },
  exterior: {
    title: "Roof or exterior work",
    note: "Not on our price list. Contact us and we'll tell you if we can help.",
  },
  structural: {
    title: "Structural work or renovation",
    note: "Not on our price list. Contact us and we'll tell you if we can help.",
  },
  other: {
    title: "Something not on our price list",
    note: "We'd rather look at it than guess. Send it over and we'll price it by hand.",
  },
} as const;
export type OutsideWork = keyof typeof outsideWork;

/** Details that would make the price firmer. */
export const missingDetails = {
  tv_size: "TV size",
  room_size: "Room size",
  item_count: "How many there are",
  measurements: "Rough measurements",
  wall_type: "Wall type (drywall, brick, concrete)",
  product_model: "Brand or model",
  photo: "A photo of the spot",
} as const;
export type MissingDetail = keyof typeof missingDetails;

export type EstimateLine = {
  categorySlug: string;
  taskTitle: string;
  quantity: number;
  /** the model had to guess the job or the quantity */
  unsure: boolean;
};

export type Estimate = {
  lines: EstimateLine[];
  outside: OutsideWork[];
  missing: MissingDetail[];
  /** true when no AI key is connected and the answer is only a demonstration */
  sample: boolean;
};
