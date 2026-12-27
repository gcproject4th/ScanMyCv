import express from "express";
import mongoose from "mongoose";


const router = express.Router();
router.get("/", (req, res) => {
    const status = ["disconnected", "connected", "connecting", "disconnecting"];
    const dbState = mongoose.connection.readyState;
    const isReady = dbState === 1;
    res.status(isReady ? 200 : 503).json({
        status: isReady ? "ok" : "degraded",
        uptime: Math.floor(process.uptime()),
        db: status[dbState] || "unknown",
        timestamp: new Date().toISOString(),
    });
});


export default router;