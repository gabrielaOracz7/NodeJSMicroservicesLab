const express = require("express");
const sequelize = require("./database");
const Book = require("./models/Book");

const app = express();
app.use(express.json());

const jwt = require("jsonwebtoken");

require("dotenv").config();
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in .env");
}

const PORT = 3001;

function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];

  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      error: "Access denied. Token required.",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(403).json({
      error: "Invalid or expired token",
    });
  }
}

app.get("/api/books", async (req, res) => {
  try {
    const books = await Book.findAll();
    res.json(books);
  } catch (error) {
    res.status(500).json({
      error: "Server error",
    });
  }
});

app.get("/api/books/:bookId", async (req, res) => {
  try {
    const book = await Book.findByPk(req.params.bookId);
    if (!book) {
      return res.status(404).json({
        error: "Book not found",
      });
    }
    res.json(book);
  } catch (error) {
    res.status(500).json({
      error: "Server error",
    });
  }
});

app.post("/api/books", authenticateToken, async (req, res) => {
  try {
    const { title, author, year } = req.body;

    // walidacja
    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof author !== "string" ||
      !author.trim() ||
      !Number.isInteger(year) ||
      year <= 0
    ) {
      return res.status(400).json({
        error: "Invalid book data",
      });
    }

    // sprawdzenie, czy istnieje juz ksiązka z tym samym tytułem, autorem i rokiem wydania
    const existingBook = await Book.findOne({
      where: {
        title,
        author,
        year,
      },
    });

    if (existingBook) {
      return res.status(409).json({
        error: "This book already exists",
      });
    }

    const book = await Book.create({
      title: title.trim(),
      author: author.trim(),
      year,
    });
    res.status(201).json({ id: book.id });
  } catch (error) {
    res.status(500).json({
      error: "Server error",
    });
  }
});

app.delete("/api/books/:bookId", authenticateToken, async (req, res) => {
  try {
    const deleted = await Book.destroy({
      where: {
        id: req.params.bookId,
      },
    });
    if (deleted === 1) {
      res.status(200).json({
        message: "Book deleted",
      });
    } else {
      res.status(404).json({
        error: "Book not found",
      });
    }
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
      console.log(`Books service running at http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database error:", error);
  });
