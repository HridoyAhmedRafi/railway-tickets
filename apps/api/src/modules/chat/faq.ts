export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
}

/**
 * Internal RTBS FAQ. Answers must stay consistent with
 * `docs/00-governance/BUSINESS-RULES.md`; do not add policies that are not
 * approved there.
 */
export const FAQS: FaqEntry[] = [
  {
    id: "FAQ-REFUND",
    question: "Do I get my money back if I cancel?",
    answer:
      "No. RTBS does not offer refunds. Cancelling a booking only releases the seats, and the fare is not returned, regardless of how the ticket was paid.",
    keywords: [
      "refund",
      "money back",
      "money returned",
      "get my money",
      "return my money",
      "reimburse",
      "reimbursement",
    ],
  },
  {
    id: "FAQ-CANCEL",
    question: "Can I cancel a booking?",
    answer:
      "Yes. You can cancel your own booking any time before the train departs from your boarding station. Cancellation is for the whole booking only; single passengers cannot be cancelled. Cancelling releases the seats immediately, and if the booking was paid, no money is returned. Cancellation is rejected at or after departure, and no-shows cannot be cancelled.",
    keywords: [
      "cancel",
      "canceling",
      "cancelling",
      "cancellation",
      "call off",
    ],
  },
  {
    id: "FAQ-HOLD",
    question: "How long are my seats held while I pay?",
    answer:
      "Seats are held for 10 minutes after you create the booking, plus a 2-minute grace period that never runs past the departure time. A payment validated after that window does not confirm the booking: the seats may already be released and the payment is flagged for manual review. You can hold only one active booking at a time.",
    keywords: [
      "hold",
      "held",
      "grace period",
      "payment window",
      "hold expire",
      "10 minutes",
      "ten minutes",
    ],
  },
  {
    id: "FAQ-PAYMENT",
    question: "How can I pay for a ticket?",
    answer:
      "The only payment method is SSLCOMMERZ hosted checkout, which covers the cards, mobile wallets, and bank options SSLCOMMERZ offers. RTBS never stores your card, wallet, or bank credentials. Cash and offline payment are not supported. A booking is confirmed only after RTBS validates the payment with SSLCOMMERZ on the server, so the browser redirect alone does not confirm it.",
    keywords: [
      "payment method",
      "pay",
      "paid",
      "paying",
      "sslcommerz",
      "card",
      "bkash",
      "nagad",
      "rocket",
      "mobile wallet",
      "wallet",
      "cash",
      "checkout",
    ],
  },
  {
    id: "FAQ-PASSENGERS",
    question: "How many passengers can I book for?",
    answer:
      "One booking covers 1 to 4 passengers. Each passenger needs a name, an age between 1 and 120, and a gender. Every passenger pays the full fare and occupies one seat; there are no child or infant discounts.",
    keywords: [
      "how many passengers",
      "passenger",
      "group booking",
      "family",
      "child",
      "children",
      "infant",
      "kid",
    ],
  },
  {
    id: "FAQ-FARE",
    question: "How is the fare calculated?",
    answer:
      "Each published route has one flat fare that applies to every journey on that route, regardless of distance or time. The total is the fare per passenger multiplied by the number of passengers. Fares are in BDT with no travel classes, taxes, or service fees, and the price you see is the price charged.",
    keywords: [
      "fare",
      "price",
      "pricing",
      "cost",
      "ticket price",
      "ticket cost",
      "how much is a ticket",
      "how much for a ticket",
      "how much does the ticket",
      "tax",
      "vat",
      "service fee",
      "discount",
      "travel class",
      "first class",
      "class",
      "classes",
    ],
  },
  {
    id: "FAQ-CUTOFF",
    question: "How late can I book a ticket?",
    answer:
      "Bookings close 5 minutes before the train departs from your boarding station. After that cutoff no new booking can be created for that journey, and a payment completing after departure never confirms a booking.",
    keywords: [
      "how late",
      "last minute",
      "cutoff",
      "cut-off",
      "5 minutes before",
      "five minutes before",
      "book after",
      "booking cutoff",
      "booking close",
      "close booking",
      "deadline",
      "minutes before departure",
    ],
  },
  {
    id: "FAQ-SEAT",
    question: "Can I choose my seat?",
    answer:
      "Seats are auto-assigned by default, and picking specific seats is optional. If you pick seats, the booking is rejected when any requested seat is unavailable, duplicated, or not on that train. Auto-assign tries to keep passengers in the same coach, but adjacent seats are not guaranteed. Availability is checked only for your boarding-to-dropping segment, so the same seat can be sold for another part of the route. A confirmed booking cannot change seats, passengers, or segment; cancel and rebook instead.",
    keywords: [
      "seat",
      "seat number",
      "window",
      "aisle",
      "coach",
      "adjacent",
      "sit together",
      "sit",
    ],
  },
  {
    id: "FAQ-PNR",
    question: "What is a PNR?",
    answer:
      "The PNR is your 10-character booking reference. It is generated when the booking is created, is unique, and never changes. Use it, or the booking entry in your dashboard, to look up the booking.",
    keywords: ["pnr", "booking reference", "reference number", "booking id", "ticket number"],
  },
  {
    id: "FAQ-EMAIL",
    question: "Do I need a verified email to book?",
    answer:
      "Yes. The account must have a verified email address before a booking can be created.",
    keywords: [
      "verified email",
      "verify email",
      "email verification",
      "verified account",
      "unverified",
    ],
  },
  {
    id: "FAQ-NIGHT",
    question: "Are there trains between midnight and 6 AM?",
    answer:
      "No. RTBS does not run services in that window: nothing departs between midnight and 6 AM. A journey booked before midnight can still arrive after midnight.",
    keywords: [
      "midnight",
      "after midnight",
      "night train",
      "overnight",
      "6 am",
      "6am",
      "before 6",
    ],
  },
  {
    id: "FAQ-MODIFY",
    question: "Can I change my booking after paying?",
    answer:
      "No. A booking cannot be modified after it is created; the passengers, seats, and journey are fixed. To travel differently, cancel before departure and create a new booking. Cancelling a paid booking does not return the fare.",
    keywords: [
      "change my booking",
      "modify",
      "modification",
      "edit booking",
      "reschedule",
      "change passenger",
      "change the date",
      "change date",
    ],
  },
];

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const singular = (token: string): string =>
  token.length > 3 && token.endsWith("s") && !token.endsWith("ss")
    ? token.slice(0, -1)
    : token;

const scoreFaq = (
  faq: FaqEntry,
  normalizedMessage: string,
  tokens: Set<string>,
): number => {
  const seen = new Set<string>();
  let score = 0;

  for (const keyword of faq.keywords) {
    const phrase = normalize(keyword);

    if (!phrase || seen.has(phrase)) continue;

    seen.add(phrase);

    if (phrase.includes(" ")) {
      if (normalizedMessage.includes(phrase)) score += 2;
    } else if (tokens.has(singular(phrase))) {
      score += 1;
    }
  }

  return score;
};

/** Returns the best matching FAQ entries for a chat message, best first. */
export const matchFaqs = (message: string, limit = 2): FaqEntry[] => {
  const normalizedMessage = normalize(message);
  const tokens = new Set(normalizedMessage.split(" ").map(singular));

  return FAQS.map((faq, index) => ({
    faq,
    index,
    score: scoreFaq(faq, normalizedMessage, tokens),
  }))
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((candidate) => candidate.faq);
};
