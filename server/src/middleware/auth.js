import jwt from "jsonwebtoken";
export function requireAuth(req, res, next) {
    const value = req.header("authorization");
    if (!value?.startsWith("Bearer "))
        return res.status(401).json({ error: "unauthorized", message: "Bearer token required" });
    try {
        req.auth = jwt.verify(value.slice(7), process.env.JWT_SECRET);
        next();
    }
    catch {
        return res.status(401).json({ error: "unauthorized", message: "Invalid or expired token" });
    }
}
export function requireRole(role) {
    return (req, res, next) => {
        if (!req.auth)
            return res.status(401).json({ error: "unauthorized", message: "Authentication required" });
        if (req.auth.role !== role)
            return res.status(403).json({ error: "forbidden", message: "Insufficient permissions" });
        next();
    };
}
