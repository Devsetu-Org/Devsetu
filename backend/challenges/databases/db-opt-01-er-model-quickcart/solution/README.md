# Solution — Optional: ER-model QuickCart

## Investigation

**Entities (example list):**  
`customers`, `addresses`, `categories`, `products`, `product_prices`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `refunds`, `warehouses`, `inventory`

**Addresses:** separate `addresses` table with `customer_id` FK (1:N).

**Historical price:** `order_items.unit_price_cents` stores the price charged; keep a `product_prices` history table for catalog changes.

**Cart ↔ products:** `cart_items` junction (`cart_id`, `product_id`, quantity…).

## Relationship notes (example)

- customers 1—N addresses  
- categories 1—N products  
- products 1—N product_prices (effective_from / effective_to)  
- customers 1—N carts; carts N—M products via cart_items  
- customers 1—N orders; orders N—M products via order_items (with unit_price_cents)  
- orders 1—N payments; payments 1—N refunds (partial OK)  
- warehouses 1—N inventory rows; inventory N—1 products  

Next optional lab: turn this into `CREATE TABLE` DDL.
