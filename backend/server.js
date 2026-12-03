const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Serverless-safe cached MongoDB connection
let cached = global._mongooseCache;
if (!cached) {
  cached = global._mongooseCache = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is not set');
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(mongoUri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 8000,
      })
      .then((mongooseInstance) => {
        console.log('✅ MongoDB connection successful');
        return mongooseInstance;
      })
      .catch((err) => {
        cached.promise = null;
        console.error('❌ MongoDB connection error:', err.message);
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
};

const requireDB = async (req, res, next) => {
  try {
    await connectDB();
    return next();
  } catch (err) {
    return res.status(503).json({
      message: 'Database connection unavailable',
      error: err.message,
    });
  }
};

const itemRoutes = require('./routes/item.route');
const expenseRoutes = require('./routes/expenseRoutes');
const authRoutes = require('./routes/authRoutes');
const chatRoutes = require('./routes/chatRoutes');
const portfolioRoutes = require('./routes/portfolioRoutes');
const stockRoutes = require('./routes/stockRoutes');
const { protect } = require('./middleware/authMiddleware');

app.get('/api/ping', (req, res) => {
  res.json({
    message: 'pong',
    timestamp: new Date(),
    dbConfigured: Boolean(process.env.MONGO_URI),
    dbReadyState: mongoose.connection.readyState,
  });
});

app.use('/api/items', requireDB, itemRoutes);
app.use('/api/auth', requireDB, authRoutes);
app.use('/api/chat', requireDB, protect, chatRoutes);
app.use('/api/portfolio', requireDB, protect, portfolioRoutes);
app.use('/api/stock', protect, stockRoutes);
app.use('/api/expenses', requireDB, protect, expenseRoutes);

app.get('/', (req, res) => {
  res.send('MERN Backend API is running.');
});

// Start Server (local / non-serverless)
if (require.main === module) {
  connectDB().catch((err) => {
    console.error('❌ Initial MongoDB connection failed:', err.message);
  });
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
}

module.exports = app;
