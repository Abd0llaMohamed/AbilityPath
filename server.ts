import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { apiRoutes } from './server/routes.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // WebRTC Signaling Logic via Socket.io
  io.on('connection', (socket) => {
    console.log('User connected to socket:', socket.id);

    socket.on('join-room', (roomId: string, userId: string) => {
      socket.join(roomId);
      socket.to(roomId).emit('user-connected', userId);

      socket.on('offer', (offer: any) => {
        socket.to(roomId).emit('offer', offer);
      });

      socket.on('answer', (answer: any) => {
        socket.to(roomId).emit('answer', answer);
      });

      socket.on('ice-candidate', (candidate: any) => {
        socket.to(roomId).emit('ice-candidate', candidate);
      });

      socket.on('disconnect', () => {
        socket.to(roomId).emit('user-disconnected', userId);
      });
    });
  });

  // API Status Check
  app.get('/api/health', (req, res) => {
    const isMongoConnected = mongoose.connection.readyState === 1;
    res.json({ 
      status: 'ok', 
      dbConnected: isMongoConnected,
      storage: isMongoConnected ? 'mongodb' : 'local_store'
    });
  });

  // DB Connection
  const mongoUri = process.env.MONGODB_URI;
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
      console.log('✅ Connected to MongoDB successfully.');
      const { cleanAndSeedMongoDatabase } = await import('./server/store.js');
      await cleanAndSeedMongoDatabase(false);
    } catch (err) {
      console.warn('⚠️  MongoDB unreachable, using clean local persistent store instead.');
      delete process.env.MONGODB_URI;
    }
  } else {
    console.log('✅ Using clean local persistent database store.');
  }

  // --- API Routes will be mounted here ---
  try {
    app.use('/api', apiRoutes);
    
    // Fallback for missing API routes to prevent Vite from serving index.html
    app.use('/api', (req, res) => {
      res.status(404).json({ success: false, error: `API route not found: ${req.method} ${req.path}` });
    });

    // Global error handler for API routes
    app.use('/api', (err: any, req: any, res: any, next: any) => {
      console.error('API Error:', err);
      res.status(500).json({ success: false, error: err.message || 'Internal Server Error' });
    });
  } catch (e) {
    console.error("Error mounting backend routes", e);
  }


  
  // File Serving (mocking GridFS/S3 for local preview)
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  // Vite Middleware for Development or Static Files for Production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
}

startServer();
