import User from "../models/user.model.js";
import {verifyToken} from "../utils/jwt.js";
import {ENV} from "../config/ENV.js";
import ApiError from "../utils/ApiError.js";

const AuthMiddleware = async (req, res, next) => {
    try {
        let token = req.cookies[ENV.cookieName];
        if (!token && req.headers.authorization?.startsWith("Bearer ")) {
            token = req.headers.authorization.slice(7).trim();
        }

        if (!token) {
            throw ApiError.unauthorized("No token provided");
        }
        const decoded = verifyToken(token);
        const user = await User.findById(decoded.id);
        if (!user) {
            throw ApiError.unauthorized("User not found");
        }
        if (
            user.passwordChangedAt &&
            decoded.iat &&
            decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime() - 1000
        ) {
            throw ApiError.unauthorized("Session expired after password change. Please sign in again.");
        }
        req.user = user;
        next();
    } catch (error) {
        if(error.name === "TokenExpiredError" || error.name === "JsonWebTokenError"){
            return next(ApiError.unauthorized("Invalid token"));
        }
        next(error);
    }
}
export default AuthMiddleware;
