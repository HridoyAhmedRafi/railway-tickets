# Database ER Diagram

> Mermaid models logical relationships. MongoDB references are ObjectIds; embedded arrays are not relationships requiring joins.

```mermaid
erDiagram
    USER ||--o{ BOOKING : owns
    USER ||--o{ SESSION : has
    USER ||--o{ ACCOUNT : has
    USER ||--o| BOOKING : active_hold

    TRAIN ||--o{ ROUTE : operates
    TRAIN ||--o{ SCHEDULE : runs
    ROUTE ||--o{ SCHEDULE : versions

    STATION ||--o{ ROUTE_STOP : listed_in
    SCHEDULE ||--o{ SEAT : generates
    SCHEDULE ||--o{ BOOKING : has
    SEAT ||--o{ ALLOCATION : contains
    BOOKING ||--|{ PASSENGER : includes
    PASSENGER }o--|| SEAT : assigned
    BOOKING ||--o{ PAYMENT : attempts
    PAYMENT ||--o{ PAYMENT_EVENT : records

    USER {
        ObjectId _id PK
        string email UK
        enum role
        enum status
        ObjectId activeHoldBookingId
        Date activeHoldExpiresAt
        boolean mustResetPassword
    }
    SESSION {
        ObjectId _id PK
        ObjectId userId FK
        string token UK
        Date expiresAt
    }
    ACCOUNT {
        ObjectId _id PK
        ObjectId userId FK
        string providerId
        string accountId
    }
    STATION {
        ObjectId _id PK
        string code UK
        string name
        boolean active
    }
    TRAIN {
        ObjectId _id PK
        string name
        string number
        string trainNumber UK
        string origin
        string destination
        string departureTime
        string arrivalTime
        string timezone
        object fare
        ObjectId operatorUserId FK
        array coachTemplates
        integer capacity
        integer confirmedCount
        boolean active
        Date createdAt
        Date updatedAt
    }
    ROUTE {
        ObjectId _id PK
        ObjectId trainId FK
        integer version
        array stops
        integer fareMinor
    }
    ROUTE_STOP {
        integer seq
        ObjectId stationId FK
        integer offsetMinutes
        integer distanceKm
    }
    SCHEDULE {
        ObjectId _id PK
        ObjectId trainId FK
        ObjectId routeId FK
        string serviceDate
        Date departureAt
        Date arrivalAt
        object routeSnapshot
        enum status
    }
    SEAT {
        ObjectId _id PK
        ObjectId scheduleId FK
        string coachCode
        string seatNumber
        array allocations
    }
    ALLOCATION {
        ObjectId bookingId FK
        integer passengerIndex
        integer fromSeq
        integer toSeq
        enum status
        Date paymentGraceUntil
    }
    BOOKING {
        ObjectId _id PK
        string pnr UK
        ObjectId userId FK
        ObjectId scheduleId FK
        object journey
        array passengers
        integer farePerPassengerMinor
        integer totalMinor
        enum status
        Date paymentGraceUntil
    }
    PASSENGER {
        string passengerId
        string name
        integer age
        enum gender
        ObjectId seatId FK
        string coachCode
        string seatNumber
    }
    PAYMENT {
        ObjectId _id PK
        ObjectId bookingId FK
        string tranId UK
        string providerPaymentId
        integer amountMinor
        enum status
    }
    PAYMENT_EVENT {
        ObjectId _id PK
        string eventKey UK
        string tranId
        enum outcome
        Date receivedAt
    }
```

## Embedding decisions

- Embed `routeSnapshot.stops` and schedule coach snapshots because schedules require immutable journey/fare evidence.
- Embed allocations in `seats` because each seat document is the atomic segment-availability and concurrency boundary.
- Embed passenger rows and journey snapshot in `bookings` because the purchase aggregate owns them and historical reads must not depend on mutable catalogs.
- Reference the canonical Better Auth `user`, schedules, routes, trains, stations, seats, and payments.
- Keep audit, outbox, idempotency, raw payment evidence, and payment attempts separate for bounded document growth and independent retention.
