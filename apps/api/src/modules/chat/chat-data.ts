import { ObjectId } from "mongodb";
import { ApiError } from "../../lib/api-error.ts";
import { bookingCollection, type IBooking } from "../booking/booking.model.ts";
import { paymentCollection, type IPayment } from "../payment/payment.model.ts";
import { trainCollection } from "../train/train.model.ts";
import {
  isUserRole,
  userCollection,
  type UserRole,
} from "../user/user.model.ts";

export interface ChatActor {
  userId: ObjectId;
  role: UserRole;
}

const PASSENGER_BOOKING_LIMIT = 3;
const PASSENGER_PAYMENT_LIMIT = 3;
const STAFF_BOOKING_LIMIT = 5;
const STAFF_PAYMENT_LIMIT = 5;

const ACCOUNT_DATA_INTENT =
  /\b(book|booking|bookings|pnr|confirmation|reference|reservation|ticket|tickets|trip|trips|journey|travel|payment|payments|paid|transaction|transactions|tran|txn|sslcommerz|checkout|receipt|invoice)\b/i;

const DHAKA_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Stored dates are Date objects, but legacy/seed rows may hold strings. */
const asDate = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  return null;
};

const formatInstant = (value: unknown): string => {
  const date = asDate(value);
  return date ? `${DHAKA_FORMAT.format(date)} Asia/Dhaka` : "not recorded";
};

const formatBdt = (minor: number): string =>
  `BDT ${(minor / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const bookingStatusLabel = (booking: IBooking): string => {
  const graceUntil = asDate(booking.paymentGraceUntil);

  if (
    booking.status === "pending_payment" &&
    graceUntil !== null &&
    graceUntil.getTime() <= Date.now()
  ) {
    return "expired (payment window closed)";
  }

  switch (booking.status) {
    case "payment_confirmed":
      return "confirmed";
    case "payment_cancelled":
      return "cancelled";
    case "payment_expired":
      return "expired";
    default:
      return "unpaid (awaiting payment)";
  }
};

const paymentStatusLabel = (payment: IPayment): string => {
  switch (payment.status) {
    case "paid":
      return "paid";
    case "initiated":
      return "started, not completed";
    case "pending":
      return "awaiting gateway confirmation";
    case "failed":
      return "failed";
    case "cancelled":
      return "cancelled";
    case "refunded":
      return "refunded";
    default:
      return payment.status;
  }
};

const formatBooking = (booking: IBooking): string =>
  `- PNR ${booking.pnr} | status ${bookingStatusLabel(booking)} | train ${booking.train.number} ${booking.train.name} | ${booking.journey.fromStation} to ${booking.journey.toStation} | service date ${booking.journey.serviceDate} | total ${formatBdt(booking.totalMinor)} | created ${formatInstant(booking.createdAt)}`;

const formatPayment = (
  payment: IPayment,
  pnrByBookingId: Map<string, string>,
): string => {
  const pnr = pnrByBookingId.get(payment.bookingId.toString());
  const paidAt = payment.paidAt
    ? ` | paid ${formatInstant(payment.paidAt)}`
    : "";

  return `- transaction ID ${payment.tranId} | status ${paymentStatusLabel(payment)} | amount ${formatBdt(payment.amountMinor)} | booking PNR ${pnr ?? "not found"} | created ${formatInstant(payment.createdAt)}${paidAt}`;
};

const loadPnrMap = async (ids: ObjectId[]): Promise<Map<string, string>> => {
  const unique = [...new Map(ids.map((id) => [id.toString(), id])).values()];

  if (unique.length === 0) return new Map();

  const rows = await bookingCollection
    .find({ _id: { $in: unique } }, { projection: { pnr: 1 } })
    .toArray();

  return new Map(rows.map((row) => [row._id.toString(), row.pnr]));
};

const bookingBlock = (bookings: IBooking[], empty: string): string[] => [
  "Bookings:",
  ...(bookings.length > 0 ? bookings.map(formatBooking) : [`- ${empty}`]),
];

const paymentBlock = (
  payments: IPayment[],
  pnrByBookingId: Map<string, string>,
  empty: string,
): string[] => [
  "Payments:",
  ...(payments.length > 0
    ? payments.map((payment) => formatPayment(payment, pnrByBookingId))
    : [`- ${empty}`]),
];

const buildPassengerData = async (actor: ChatActor): Promise<string> => {
  const [bookings, payments] = await Promise.all([
    bookingCollection
      .find({ userId: actor.userId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(PASSENGER_BOOKING_LIMIT)
      .toArray(),
    paymentCollection
      .find({ userId: actor.userId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(PASSENGER_PAYMENT_LIMIT)
      .toArray(),
  ]);
  const pnrByBookingId = await loadPnrMap(
    payments.map((payment) => payment.bookingId),
  );

  return [
    "RTBS ACCOUNT DATA for the signed-in passenger (read from RTBS for this request; newest first).",
    "Scope: only this passenger's own bookings and payments.",
    "",
    ...bookingBlock(bookings, "none found for this account."),
    "",
    ...paymentBlock(payments, pnrByBookingId, "none found for this account."),
  ].join("\n");
};

const buildAdminData = async (): Promise<string> => {
  const [bookings, payments] = await Promise.all([
    bookingCollection
      .find({})
      .sort({ createdAt: -1, _id: -1 })
      .limit(STAFF_BOOKING_LIMIT)
      .toArray(),
    paymentCollection
      .find({})
      .sort({ createdAt: -1, _id: -1 })
      .limit(STAFF_PAYMENT_LIMIT)
      .toArray(),
  ]);
  const pnrByBookingId = await loadPnrMap(
    payments.map((payment) => payment.bookingId),
  );

  return [
    "RTBS ACCOUNT DATA for the signed-in admin (read from RTBS for this request; newest first).",
    "Scope: platform-wide recent bookings and payments.",
    "",
    ...bookingBlock(bookings, "none found on the platform."),
    "",
    ...paymentBlock(payments, pnrByBookingId, "none found on the platform."),
  ].join("\n");
};

const buildOperatorData = async (actor: ChatActor): Promise<string> => {
  const trains = await trainCollection
    .find({ createdByUserId: actor.userId }, { projection: { _id: 1 } })
    .toArray();
  const trainIds = trains.map((train) => train._id);

  if (trainIds.length === 0) {
    return [
      "RTBS ACCOUNT DATA for the signed-in train operator (read from RTBS for this request; newest first).",
      "Scope: only bookings and payments for trains created by this operator account.",
      "",
      ...bookingBlock([], "this operator account has no trains yet."),
      "",
      ...paymentBlock(
        [],
        new Map(),
        "this operator account has no trains yet.",
      ),
    ].join("\n");
  }

  const [bookings, bookingIds] = await Promise.all([
    bookingCollection
      .find({ trainId: { $in: trainIds } })
      .sort({ createdAt: -1, _id: -1 })
      .limit(STAFF_BOOKING_LIMIT)
      .toArray(),
    bookingCollection.distinct("_id", { trainId: { $in: trainIds } }),
  ]);
  const payments =
    bookingIds.length > 0
      ? await paymentCollection
          .find({ bookingId: { $in: bookingIds } })
          .sort({ createdAt: -1, _id: -1 })
          .limit(STAFF_PAYMENT_LIMIT)
          .toArray()
      : [];
  const pnrByBookingId = await loadPnrMap([
    ...bookings.map((booking) => booking._id),
    ...payments.map((payment) => payment.bookingId),
  ]);

  return [
    "RTBS ACCOUNT DATA for the signed-in train operator (read from RTBS for this request; newest first).",
    "Scope: only bookings and payments for trains created by this operator account.",
    "",
    ...bookingBlock(bookings, "none found for this operator's trains."),
    "",
    ...paymentBlock(
      payments,
      pnrByBookingId,
      "none found for this operator's trains.",
    ),
  ].join("\n");
};

/** Reads a signed-in account and its role. The role always comes from the DB. */
export const loadChatActor = async (
  userId: string,
): Promise<ChatActor | null> => {
  if (!ObjectId.isValid(userId)) {
    throw ApiError.validation("actor.userId must be a valid id.");
  }

  const id = new ObjectId(userId);
  const user = await userCollection.findOne(
    { _id: id },
    { projection: { role: 1 } },
  );

  if (!user) return null;

  return {
    userId: id,
    role: isUserRole(user.role) ? user.role : "passenger",
  };
};

/**
 * True when the current message or a recent turn is about account records, so
 * unrelated chat does not read or send them.
 */
export const wantsAccountData = (
  message: string,
  history: readonly { content: string }[] = [],
): boolean =>
  ACCOUNT_DATA_INTENT.test(message) ||
  history.some((turn) => ACCOUNT_DATA_INTENT.test(turn.content));

/**
 * Builds the authoritative data block for one chat request. Every query is
 * scoped by the role read from the database: a passenger sees only their own
 * records, an operator only their trains, an admin the platform.
 */
export const buildChatData = async (actor: ChatActor): Promise<string> => {
  if (actor.role === "admin") return buildAdminData();
  if (actor.role === "train_operator") return buildOperatorData(actor);
  return buildPassengerData(actor);
};
