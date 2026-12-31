export const tables: Record<string, string[]> = {
  products: ['id', 'name', 'category', 'price', 'stock'],
  customers: ['id', 'name', 'city', 'email', 'joined'],
  orders: ['id', 'customer_id', 'product_id', 'quantity', 'total', 'status', 'ordered_on'],
}

/** A small café chain. All people and sales are made up. */
export const seed = `
CREATE TABLE products (id int PRIMARY KEY, name text NOT NULL, category text NOT NULL, price int NOT NULL, stock int NOT NULL);
INSERT INTO products VALUES
(1,'Barako Brew','Coffee',95,40),(2,'Spanish Latte','Coffee',145,32),(3,'Iced Americano','Coffee',110,55),
(4,'Ube Latte','Coffee',160,18),(5,'Caramel Macchiato','Coffee',165,0),(6,'Calamansi Iced Tea','Tea',85,60),
(7,'Wintermelon Milk Tea','Tea',120,25),(8,'Hojicha Latte','Tea',150,12),(9,'Ensaymada','Pastry',65,30),
(10,'Cheese Roll','Pastry',55,0),(11,'Banana Bread','Pastry',75,14),(12,'Tuna Pandesal','Sandwich',90,22);
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL, city text NOT NULL, email text, joined date NOT NULL);
INSERT INTO customers VALUES
(1,'Andrea Villanueva','Quezon City','andrea.v@example.com','2025-01-14'),(2,'Marco Dela Cruz','Cebu City',NULL,'2025-02-03'),
(3,'Liza Fernandez','Davao City','liza.f@example.com','2025-02-20'),(4,'Paolo Reyes','Quezon City','paolo.r@example.com','2025-03-08'),
(5,'Grace Tan','Cebu City','grace.tan@example.com','2025-03-30'),(6,'Noel Bautista','Baguio City',NULL,'2025-04-11'),
(7,'Carla Mendoza','Quezon City','carla.m@example.com','2025-05-02'),(8,'Ramon Santos','Iloilo City',NULL,'2025-05-19'),
(9,'Bea Navarro','Davao City','bea.n@example.com','2025-06-07'),(10,'Miguel Ocampo','Cebu City','miguel.o@example.com','2025-07-21');
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customers, product_id int REFERENCES products, quantity int NOT NULL, total int NOT NULL, status text NOT NULL, ordered_on date NOT NULL);
INSERT INTO orders VALUES
(1,1,2,2,290,'paid','2025-08-01'),(2,2,1,1,95,'paid','2025-08-01'),(3,3,6,3,255,'paid','2025-08-02'),(4,5,4,1,160,'refunded','2025-08-02'),
(5,1,9,4,260,'paid','2025-08-03'),(6,7,7,2,240,'paid','2025-08-03'),(7,4,3,1,110,'paid','2025-08-04'),(8,6,12,2,180,'pending','2025-08-04'),
(9,9,8,1,150,'paid','2025-08-05'),(10,10,2,3,435,'paid','2025-08-05'),(11,2,11,2,150,'paid','2025-08-06'),(12,3,1,2,190,'refunded','2025-08-06'),
(13,5,6,5,425,'paid','2025-08-07'),(14,7,4,2,320,'paid','2025-08-08'),(15,1,3,1,110,'pending','2025-08-08'),(16,9,9,6,390,'paid','2025-08-09'),
(17,4,3,1,110,'paid','2025-08-09'),(18,10,12,4,360,'paid','2025-08-10'),(19,6,2,1,145,'pending','2025-08-10'),(20,5,11,3,225,'paid','2025-08-11');
`
