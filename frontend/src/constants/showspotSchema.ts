/** ShowSpot Part A schema — mirrored from backend/challenges/databases/_lib/showspot_schema.json */
export type ShowspotSchemaColumn = { name: string; type: string; notes?: string };
export type ShowspotSchemaTable = { name: string; blurb?: string; columns: ShowspotSchemaColumn[] };
export type ShowspotSchemaRelationship = { from: string; to: string; notes?: string };
export type ShowspotSchema = {
  overview?: string;
  tables: ShowspotSchemaTable[];
  relationships: ShowspotSchemaRelationship[];
};

export const SHOWSPOT_SCHEMA: ShowspotSchema = {
  "overview": "ShowSpot stores ticketing facts across related tables \u2014 place (venues \u2192 seats), catalog & schedule (movies, shows), and commerce (customers, bookings, seats sold, payments, refunds). Amounts are integer cents; some payments have no booking on purpose. Open the ER diagram for the full entity\u2013relationship map.",
  "tables": [
    {
      "name": "venues",
      "columns": [
        {
          "name": "id",
          "type": "TEXT",
          "notes": "PK"
        },
        {
          "name": "name",
          "type": "TEXT"
        },
        {
          "name": "city",
          "type": "TEXT",
          "notes": "City name on the venue row"
        }
      ]
    },
    {
      "name": "seats",
      "columns": [
        {
          "name": "id",
          "type": "TEXT",
          "notes": "PK"
        },
        {
          "name": "venue_id",
          "type": "TEXT",
          "notes": "FK \u2192 venues"
        },
        {
          "name": "row_label",
          "type": "TEXT"
        },
        {
          "name": "seat_number",
          "type": "INTEGER"
        },
        {
          "name": "category",
          "type": "TEXT",
          "notes": "standard / recliner / vip"
        }
      ]
    },
    {
      "name": "movies",
      "columns": [
        {
          "name": "id",
          "type": "TEXT",
          "notes": "PK"
        },
        {
          "name": "title",
          "type": "TEXT"
        },
        {
          "name": "runtime_min",
          "type": "INTEGER"
        }
      ]
    },
    {
      "name": "shows",
      "columns": [
        {
          "name": "id",
          "type": "TEXT",
          "notes": "PK"
        },
        {
          "name": "venue_id",
          "type": "TEXT",
          "notes": "FK \u2192 venues"
        },
        {
          "name": "movie_id",
          "type": "TEXT",
          "notes": "FK \u2192 movies"
        },
        {
          "name": "starts_at",
          "type": "TEXT"
        },
        {
          "name": "base_price_cents",
          "type": "INTEGER"
        },
        {
          "name": "status",
          "type": "TEXT",
          "notes": "scheduled / cancelled"
        }
      ]
    },
    {
      "name": "customers",
      "columns": [
        {
          "name": "id",
          "type": "TEXT",
          "notes": "PK"
        },
        {
          "name": "name",
          "type": "TEXT"
        },
        {
          "name": "phone",
          "type": "TEXT"
        },
        {
          "name": "email",
          "type": "TEXT"
        }
      ]
    },
    {
      "name": "bookings",
      "columns": [
        {
          "name": "id",
          "type": "TEXT",
          "notes": "PK"
        },
        {
          "name": "show_id",
          "type": "TEXT",
          "notes": "FK \u2192 shows"
        },
        {
          "name": "customer_id",
          "type": "TEXT",
          "notes": "FK \u2192 customers"
        },
        {
          "name": "status",
          "type": "TEXT",
          "notes": "confirmed / cancelled / refunded"
        },
        {
          "name": "total_cents",
          "type": "INTEGER"
        },
        {
          "name": "created_at",
          "type": "TEXT"
        }
      ]
    },
    {
      "name": "booking_seats",
      "columns": [
        {
          "name": "booking_id",
          "type": "TEXT",
          "notes": "FK \u2192 bookings"
        },
        {
          "name": "seat_id",
          "type": "TEXT",
          "notes": "FK \u2192 seats"
        }
      ]
    },
    {
      "name": "payments",
      "columns": [
        {
          "name": "id",
          "type": "TEXT",
          "notes": "PK"
        },
        {
          "name": "booking_id",
          "type": "TEXT",
          "notes": "Nullable \u2014 orphans exist"
        },
        {
          "name": "amount_cents",
          "type": "INTEGER"
        },
        {
          "name": "status",
          "type": "TEXT",
          "notes": "captured / failed / refunded"
        },
        {
          "name": "created_at",
          "type": "TEXT"
        }
      ]
    },
    {
      "name": "refunds",
      "columns": [
        {
          "name": "id",
          "type": "TEXT",
          "notes": "PK"
        },
        {
          "name": "booking_id",
          "type": "TEXT",
          "notes": "FK \u2192 bookings"
        },
        {
          "name": "payment_id",
          "type": "TEXT",
          "notes": "FK \u2192 payments"
        },
        {
          "name": "amount_cents",
          "type": "INTEGER"
        },
        {
          "name": "created_at",
          "type": "TEXT"
        }
      ]
    }
  ],
  "relationships": [
    {
      "from": "seats.venue_id",
      "to": "venues.id"
    },
    {
      "from": "shows.venue_id",
      "to": "venues.id"
    },
    {
      "from": "shows.movie_id",
      "to": "movies.id"
    },
    {
      "from": "bookings.show_id",
      "to": "shows.id"
    },
    {
      "from": "bookings.customer_id",
      "to": "customers.id"
    },
    {
      "from": "booking_seats.booking_id",
      "to": "bookings.id"
    },
    {
      "from": "booking_seats.seat_id",
      "to": "seats.id"
    },
    {
      "from": "payments.booking_id",
      "to": "bookings.id",
      "notes": "May be NULL"
    },
    {
      "from": "refunds.booking_id",
      "to": "bookings.id"
    },
    {
      "from": "refunds.payment_id",
      "to": "payments.id"
    }
  ]
};
