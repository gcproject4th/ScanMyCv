import mongoose from "mongoose";
import {ENV} from "./ENV.js";

const connectDB = async () => {
    try {
        await mongoose.connect(ENV.mongoUrl);
    } catch (error) {
        console.error('Error in DB connection', error);
        throw error;
    }
}

export default connectDB;