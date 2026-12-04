const express = require("express");
const sequelize = require("./database");
const User = require("./models/User");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

require("dotenv").config();
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in .env");
}

const app = express();
app.use(express.json());

const PORT = 3003;

function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

app.post("/api/register", async (req, res) => {
  try {
    const { email, password } = req.body;

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        error: "Invalid email",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        error: "Invalid password",
      });
    }

    // Sprawdzenie, czy użytkownik już istnieje
    const existingUser = await User.findOne({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return res.status(409).json({
        error: "User already exists",
      });
    }

    // hashowanie hasla
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      email: normalizedEmail,
      password: hashedPassword,
    });
    res.status(201).json({ id: user.id });
  } catch (error) {
    res.status(500).json({
      error: "Server error",
    });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        error: "Invalid email",
      });
    }

    if (typeof password !== "string" || password.length === 0) {
      return res.status(400).json({
        error: "Password is required",
      });
    }

    // szukanie uzytkownika
    const user = await User.findOne({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    // generowanie tokenu
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    res.status(200).json({
      message: "Login successful",
      token,
    });
  } catch (error) {
    res.status(500).json({
      error: "Server error",
    });
  }
});

sequelize
  .sync()
  .then(() => {
    console.log("Database connected");

    app.listen(PORT, () => {
      console.log(`Users service running at http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database error:", error);
  });
