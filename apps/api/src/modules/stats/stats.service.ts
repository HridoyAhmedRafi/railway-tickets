import { ObjectId, type Document } from "mongodb";
import { ApiError } from "../../lib/api-error.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import { trainCollection } from "../train/train.model.ts";
import { userCollection } from "../user/user.model.ts";

const DHAKA_TZ = "Asia/Dhaka";
const DHAKA_OFFSET = "+06:00";
const DAY_MS = 24 * 60 * 60 * 1000;
const CURRENCY = "BDT" as const;
const LAST_DAYS = 7;

export interface StatusCount {
  status: string;
  count: number;
}

export interface DayPoint {
  date: string;
  bookings: number;
  confirmedRevenueMinor: number;
}

export interface Overview {
  scope: "platform" | "operator";
  totals: {
    bookings: number;
    confirmedBookings: number;
    confirmedPassengers: number;
    confirmedRevenueMinor: number;
    currency: "BDT";
  };
  statusCounts: StatusCount[];
  last7Days: DayPoint[];
  fleet: {
    trains: number;
    capacity: number;
    confirmedSeats: number;
    utilizationPercent: number;
  };
  accounts?: {
    passenger: number;
    train_operator: number;
    admin: number;
    total: number;
  };
}

/**
 * The stored status set is still mixed (`payment_confirmed` from the payment
 * handler and `confirmed` in the docs), so reads treat both as confirmed. An
 * unpaid booking past its grace is reported as expired, matching the UI.
 */
const effectiveStatus: Document = {
  $switch: {
    branches: [
      {
        case: {
          $and: [
            { $eq: ["$status", "pending_payment"] },
            { $lte: ["$paymentGraceUntil", "$$NOW"] },
          ],
        },
        then: "expired",
      },
      {
        case: {
          $in: ["$status", ["payment_confirmed", "confirmed"]],
        },
        then: "confirmed",
      },
      {
        case: {
          $in: ["$status", ["payment_cancelled", "cancelled"]],
        },
        then: "cancelled",
      },
      {
        case: {
          $in: ["$status", ["payment_expired", "expired"]],
        },
        then: "expired",
      },
    ],
    default: "pending_payment",
  },
};

const isConfirmed = { $eq: ["$effectiveStatus", "confirmed"] };

const dhakaDay = (date: Date): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

/** The last seven calendar days in Bangladesh, oldest first, including today. */
const lastSevenDayKeys = (): string[] => {
  const today = dhakaDay(new Date());
  const start = new Date(`${today}T00:00:00${DHAKA_OFFSET}`);
  start.setUTCDate(start.getUTCDate() - (LAST_DAYS - 1));

  return Array.from({ length: LAST_DAYS }, (_, index) =>
    dhakaDay(new Date(start.getTime() + index * DAY_MS)),
  );
};

interface BookingFacet {
  totals: {
    bookings: number;
    confirmedBookings: number;
    confirmedPassengers: number;
    confirmedRevenueMinor: number;
  }[];
  statusCounts: { _id: string; count: number }[];
  last7Days: { _id: string; bookings: number; confirmedRevenueMinor: number }[];
}

const readBookingStats = async (trainIds: ObjectId[] | null) => {
  const days = lastSevenDayKeys();
  const since = new Date(`${days[0]}T00:00:00${DHAKA_OFFSET}`);
  const match = trainIds ? { trainId: { $in: trainIds } } : {};

  const [facet] = await bookingCollection
    .aggregate<BookingFacet>([
      { $match: match },
      { $addFields: { effectiveStatus } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                bookings: { $sum: 1 },
                confirmedBookings: {
                  $sum: { $cond: [isConfirmed, 1, 0] },
                },
                confirmedPassengers: {
                  $sum: { $cond: [isConfirmed, "$passengerCount", 0] },
                },
                confirmedRevenueMinor: {
                  $sum: { $cond: [isConfirmed, "$totalMinor", 0] },
                },
              },
            },
          ],
          statusCounts: [
            { $group: { _id: "$effectiveStatus", count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } },
          ],
          last7Days: [
            { $match: { createdAt: { $gte: since } } },
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: "%Y-%m-%d",
                    date: "$createdAt",
                    timezone: DHAKA_TZ,
                  },
                },
                bookings: { $sum: 1 },
                confirmedRevenueMinor: {
                  $sum: { $cond: [isConfirmed, "$totalMinor", 0] },
                },
              },
            },
            { $sort: { _id: 1 } },
          ],
        },
      },
    ])
    .toArray();

  const totalsRow = facet?.totals[0];

  const totals = {
    bookings: totalsRow?.bookings ?? 0,
    confirmedBookings: totalsRow?.confirmedBookings ?? 0,
    confirmedPassengers: totalsRow?.confirmedPassengers ?? 0,
    confirmedRevenueMinor: totalsRow?.confirmedRevenueMinor ?? 0,
  };

  const byDay = new Map((facet?.last7Days ?? []).map((day) => [day._id, day]));

  return {
    totals,
    statusCounts: (facet?.statusCounts ?? []).map((row) => ({
      status: row._id,
      count: row.count,
    })),
    last7Days: days.map((date) => {
      const day = byDay.get(date);
      return {
        date,
        bookings: day?.bookings ?? 0,
        confirmedRevenueMinor: day?.confirmedRevenueMinor ?? 0,
      };
    }),
  };
};

const readFleetStats = async (createdByUserId?: ObjectId) => {
  const match = createdByUserId ? { createdByUserId } : {};
  const [row] = await trainCollection
    .aggregate<{ trains: number; capacity: number }>([
      { $match: match },
      {
        $group: {
          _id: null,
          trains: { $sum: 1 },
          capacity: { $sum: "$capacity" },
        },
      },
    ])
    .toArray();

  return {
    trains: row?.trains ?? 0,
    capacity: row?.capacity ?? 0,
  };
};

const readOperatorTrainIds = (createdByUserId: ObjectId): Promise<ObjectId[]> =>
  trainCollection
    .find({ createdByUserId }, { projection: { _id: 1 } })
    .toArray()
    .then((trains) => trains.map((train) => train._id));

const readAccountCounts = async () => {
  const rows = await userCollection
    .aggregate<{ _id: string | null; count: number }>([
      {
        $group: {
          _id: { $ifNull: ["$role", "passenger"] },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const counts = { passenger: 0, train_operator: 0, admin: 0, total: 0 };

  for (const row of rows) {
    counts.total += row.count;
    if (row._id === "passenger") counts.passenger = row.count;
    if (row._id === "train_operator") counts.train_operator = row.count;
    if (row._id === "admin") counts.admin = row.count;
  }

  return counts;
};

/**
 * Dashboard monitoring data. Everything is aggregated in MongoDB: bookings are
 * grouped by effective status and day, trains by capacity, users by role.
 */
const getOverview = async (createdByUserId?: string): Promise<Overview> => {
  let operatorId: ObjectId | undefined;

  if (createdByUserId) {
    if (!ObjectId.isValid(createdByUserId)) {
      throw ApiError.validation("createdByUserId must be a valid id.");
    }

    operatorId = new ObjectId(createdByUserId);
  }

  const trainIds = operatorId ? await readOperatorTrainIds(operatorId) : null;
  const [fleet, bookingStats, accounts] = await Promise.all([
    readFleetStats(operatorId),
    readBookingStats(trainIds),
    operatorId ? Promise.resolve(undefined) : readAccountCounts(),
  ]);

  const utilizationPercent =
    fleet.capacity > 0
      ? Math.round(
          (bookingStats.totals.confirmedPassengers / fleet.capacity) * 1000,
        ) / 10
      : 0;

  return {
    scope: operatorId ? "operator" : "platform",
    totals: {
      ...bookingStats.totals,
      currency: CURRENCY,
    },
    statusCounts: bookingStats.statusCounts,
    last7Days: bookingStats.last7Days,
    fleet: {
      ...fleet,
      confirmedSeats: bookingStats.totals.confirmedPassengers,
      utilizationPercent,
    },
    accounts,
  };
};

export default { getOverview };
