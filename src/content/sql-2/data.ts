import { makeDb } from '../db.ts'

/** An online shop for outdoor gear. All people and numbers are made up. Every order total equals its items, and payments match unless an order is still open. */
export const shop = makeDb({
  customers: { cols: ['id', 'name', 'city', 'referred_by'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'int REFERENCES customers'], rows: [
    [1, 'Alma Reyes', 'Makati', null], [2, 'Ben Torres', 'Cebu City', 1], [3, 'Carla Dizon', 'Davao City', 1], [4, 'Diego Ramos', 'Makati', 2],
    [5, 'Ella Navarro', 'Baguio', null], [6, 'Franco Lim', 'Cebu City', 5], [7, 'Gina Soriano', 'Iloilo City', null], [8, 'Hugo Mercado', 'Makati', 7] ] },
  products: { cols: ['id', 'name', 'category', 'price'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'int NOT NULL'], rows: [
    [1, 'Trail Backpack 40L', 'Bags', 3200], [2, 'Day Pack 18L', 'Bags', 1450], [3, 'Dry Bag 10L', 'Bags', 480], [4, 'Two-Person Tent', 'Camping', 5400], [5, 'Sleeping Mat', 'Camping', 950],
    [6, 'Camp Stove', 'Camping', 1800], [7, 'Steel Bottle', 'Drinkware', 650], [8, 'Folding Cup', 'Drinkware', 220], [9, 'Headlamp', 'Lights', 780], [10, 'Rain Poncho', 'Clothing', 390] ] },
  orders: { cols: ['id', 'customer_id', 'status', 'ordered_on'], types: ['int PRIMARY KEY', 'int REFERENCES customers', 'text NOT NULL', 'date NOT NULL'], rows: [
    [1, 1, 'delivered', '2025-09-02'], [2, 2, 'delivered', '2025-09-03'], [3, 1, 'delivered', '2025-09-10'], [4, 3, 'cancelled', '2025-09-12'], [5, 4, 'delivered', '2025-09-15'], [6, null, 'delivered', '2025-09-18'],
    [7, 5, 'delivered', '2025-09-25'], [8, 2, 'shipped', '2025-10-01'], [9, 1, 'delivered', '2025-10-04'], [10, 6, 'delivered', '2025-10-08'], [11, null, 'shipped', '2025-10-12'], [12, 5, 'placed', '2025-10-15'] ] },
  order_items: { cols: ['id', 'order_id', 'product_id', 'quantity', 'unit_price'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES orders', 'int NOT NULL REFERENCES products', 'int NOT NULL', 'int NOT NULL'], rows: [
    [1, 1, 1, 1, 3200], [2, 1, 7, 2, 650], [3, 2, 2, 1, 1450], [4, 2, 8, 4, 220], [5, 3, 4, 1, 5400], [6, 4, 4, 1, 5400], [7, 5, 5, 2, 950], [8, 5, 6, 1, 1800], [9, 6, 7, 1, 650],
    [10, 7, 3, 3, 480], [11, 7, 7, 1, 650], [12, 8, 1, 1, 3200], [13, 9, 8, 2, 220], [14, 9, 3, 1, 480], [15, 10, 2, 2, 1450], [16, 11, 6, 1, 1800], [17, 12, 5, 1, 950] ] },
  payments: { cols: ['id', 'order_id', 'method', 'amount', 'paid_on'], types: ['int PRIMARY KEY', 'int NOT NULL REFERENCES orders', 'text NOT NULL', 'int NOT NULL', 'date NOT NULL'], rows: [
    [1, 1, 'card', 2500, '2025-09-02'], [2, 1, 'wallet', 2000, '2025-09-05'], [3, 2, 'card', 2330, '2025-09-03'], [4, 3, 'card', 2700, '2025-09-10'], [5, 3, 'card', 2700, '2025-10-10'], [6, 5, 'wallet', 3700, '2025-09-15'],
    [7, 6, 'cash', 650, '2025-09-18'], [8, 7, 'wallet', 2090, '2025-09-25'], [9, 8, 'card', 1600, '2025-10-01'], [10, 9, 'cash', 920, '2025-10-04'], [11, 10, 'card', 2900, '2025-10-08'], [12, 11, 'wallet', 1800, '2025-10-12'] ] },
  staff: { cols: ['id', 'name', 'role', 'manager_id'], types: ['int PRIMARY KEY', 'text NOT NULL', 'text NOT NULL', 'int REFERENCES staff'], rows: [
    [1, 'Rina Valdez', 'Owner', null], [2, 'Oscar Chan', 'Store manager', 1], [3, 'Tess Aguilar', 'Warehouse lead', 1], [4, 'Leo Santos', 'Cashier', 2], [5, 'Mia Cortez', 'Cashier', 2], [6, 'Jay Ponce', 'Packer', 3] ] },
})
