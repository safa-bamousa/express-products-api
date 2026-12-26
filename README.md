
# Express Products API with MongoDB and Redis

## Description
REST API developed using Node.js and Express.js.

The application uses:
- MongoDB to store products.
- Redis to cache products responses.
- DummyJSON API to import products.

## Technologies
- Node.js
- Express.js
- MongoDB
- Redis

## Installation

1. Clone the repository:

   git clone YOUR_GITHUB_REPOSITORY_URL

2. Install dependencies:

   npm install

3. Start MongoDB and Redis:

   docker compose up -d

4. Start the API:

   npm run dev

## Endpoints

### Seed Products
GET /seed/products

Imports all products from DummyJSON into MongoDB
without duplicates.

### Get Products
GET /products?limit=10&skip=0

Returns products with pagination.

## Cache System

- HIT: Data retrieved from Redis.
- MISS: Data retrieved from MongoDB.
- Cache expiration: 60 seconds.

Each response contains:
- products
- total
- limit
- skip
- cache
- duration
