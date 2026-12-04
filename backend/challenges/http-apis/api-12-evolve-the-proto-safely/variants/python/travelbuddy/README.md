# Explore — GraphQL toy slice

REST `/trips` already works. Add GraphQL at `POST /graphql` so a client can ask for a trip name plus nested stops in one request.

Keep REST working. Unknown trip → GraphQL error or null, not an HTTP 500.
