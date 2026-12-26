
const express = require("express");
const { MongoClient } = require("mongodb");
const { createClient } = require("redis");
const { performance } = require("perf_hooks");

const app = express();
const PORT = 3000;

// MongoDB configuration
const mongoClient = new MongoClient("mongodb://localhost:27017");
let productsCollection;

// Redis configuration
const redisClient = createClient({
    url: "redis://localhost:6379"
});

redisClient.on("error", (err) => {
    console.error("Redis Error:", err);
});

// Connect to MongoDB and Redis
async function connectDB() {
    await mongoClient.connect();

    const db = mongoClient.db("productsDB");
    productsCollection = db.collection("products");

    // Ensure that product IDs are unique
    await productsCollection.createIndex(
        { id: 1 },
        { unique: true }
    );

    await redisClient.connect();

    console.log("MongoDB connected!");
    console.log("Redis connected!");
}

// 1. Seed products from DummyJSON
app.get("/seed/products", async (req, res) => {
    try {
        const response = await fetch(
            "https://dummyjson.com/products?limit=0"
        );

        if (!response.ok) {
            throw new Error("Failed to fetch DummyJSON products");
        }

        const data = await response.json();

        const operations = data.products.map(product => ({
            updateOne: {
                filter: { id: product.id },
                update: { $setOnInsert: product },
                upsert: true
            }
        }));

        const result = await productsCollection.bulkWrite(
            operations,
            { ordered: false }
        );

        // Clear products cache after seeding
        const keys = await redisClient.keys("products:*");

        if (keys.length > 0) {
            await redisClient.del(keys);
        }

        res.json({
            message: "Products seeded successfully",
            total: data.products.length,
            inserted: result.upsertedCount
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});

// 2. Get products with Redis cache
app.get("/products", async (req, res) => {
    const start = performance.now();

    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit) || 10, 1),
            100
        );

        const skip = Math.max(
            parseInt(req.query.skip) || 0,
            0
        );

        // Cache key based on URL parameters
        const cacheKey = `products:${limit}:${skip}`;

        // Check Redis cache
        const cachedData = await redisClient.get(cacheKey);

        if (cachedData) {
            const duration = (
                performance.now() - start
            ).toFixed(2);

            return res.json({
                ...JSON.parse(cachedData),
                cache: "HIT",
                duration: `${duration} ms`
            });
        }

        // Cache MISS: retrieve from MongoDB
        const products = await productsCollection
            .find({}, { projection: { _id: 0 } })
            .skip(skip)
            .limit(limit)
            .toArray();

        const total = await productsCollection.countDocuments();

        const responseData = {
            products,
            total,
            limit,
            skip
        };

        // Store result in Redis for 60 seconds
        await redisClient.set(
            cacheKey,
            JSON.stringify(responseData),
            { EX: 60 }
        );

        const duration = (
            performance.now() - start
        ).toFixed(2);

        res.json({
            ...responseData,
            cache: "MISS",
            duration: `${duration} ms`
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});

// Start server
connectDB()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    })
    .catch(error => {
        console.error("Connection error:", error);
        process.exit(1);
    });
