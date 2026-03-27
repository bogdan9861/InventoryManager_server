// app.js
const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "public/uploads")));

// Routes
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/devices", require("./routes/device.routes"));
app.use("/api/transactions", require("./routes/transaction.routes"));
app.use("/api/users", require("./routes/user.routes"));
app.use("/api/categories", require("./routes/category.routes"));
app.use("/api/locations", require("./routes/location.routes"));
app.use("/api/reservations", require("./routes/reservation.routes"));
app.use("/api/dashboard", require("./routes/dashboard.routes"));
app.use("/api/settings", require("./routes/settings.routes"));
app.use("/api/notifications", require("./routes/notification.routes"));

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res
    .status(500)
    .json({ message: "Something went wrong!", error: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;
