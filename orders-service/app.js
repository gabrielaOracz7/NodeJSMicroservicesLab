const express = require("express");
const sequelize = require("./database");
const Order = require("./models/Order");
const jwt = require("jsonwebtoken");

require("dotenv").config();
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in .env");
}

const app = express();
app.use(express.json());

const PORT = 3002;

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

app.get("/api/orders/:userId", authenticateToken, async (req, res) => {
  try {
    const userId = Number(req.params.userId);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        error: "Invalid user ID",
      });
    }

    // uzytkownik moze pobierac tyklo swoje zamówienia
    if (userId !== req.user.id) {
      return res.status(403).json({
        error: "Access denied",
      });
    }

    const orders = await Order.findAll({
      where: { userId },
    });

    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({
      error: "Server error",
    });
  }
});

app.post("/api/orders", authenticateToken, async (req, res) => {
  try {
    const bookId = Number(req.body.bookId);
    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(bookId) || bookId <= 0) {
      return res.status(400).json({
        error: "Invalid book ID",
      });
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({
        error: "Invalid quantity",
      });
    }

    // czy ksiazka istnieje w books service
    let bookResponse;

    try {
      bookResponse = await fetch(`http://localhost:3001/api/books/${bookId}`);
    } catch (error) {
      return res.status(503).json({
        error: "Books service unavailable",
      });
    }
    if (bookResponse.status === 404) {
      return res.status(404).json({
        error: "Book not found",
      });
    }
    if (!bookResponse.ok) {
      return res.status(502).json({
        error: "Books service error",
      });
    }

    // tworzenie zamowienia
    const order = await Order.create({
      userId: req.user.id,
      bookId,
      quantity,
    });

    res.status(201).json({
      id: order.id,
    });
  } catch (error) {
    res.status(500).json({
      error: "Server error",
    });
  }
});

app.delete("/api/orders/:orderId", authenticateToken, async (req, res) => {
  try {
    const orderId = Number(req.params.orderId);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({
        error: "Invalid order ID",
      });
    }

    const order = await Order.findOne({
      where: {
        id: orderId,
        userId: req.user.id,
      },
    });

    if (!order) {
      return res.status(404).json({
        error: "Order not found",
      });
    }

    await order.destroy(); // usuwanie

    res.status(200).json({
      message: "Order deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      error: "Server error",
    });
  }
});

app.patch("/api/orders/:orderId", authenticateToken, async (req, res) => {
  try {
    const orderId = Number(req.params.orderId);
    const { bookId, quantity } = req.body;

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({
        error: "Invalid order ID",
      });
    }

    if (bookId === undefined && quantity === undefined) {
      return res.status(400).json({
        error: "Nothing to update",
      });
    }

    const order = await Order.findOne({
      where: {
        id: orderId,
        userId: req.user.id,
      },
    });

    if (!order) {
      return res.status(404).json({
        error: "Order not found",
      });
    }

    // walidacja bookId
    if (bookId !== undefined) {
      if (!Number.isInteger(bookId) || bookId <= 0) {
        return res.status(400).json({
          error: "Invalid book ID",
        });
      }

      let bookResponse;

      try {
        bookResponse = await fetch(`http://localhost:3001/api/books/${bookId}`);
      } catch (error) {
        return res.status(503).json({
          error: "Books service unavailable",
        });
      }

      if (bookResponse.status === 404) {
        return res.status(404).json({
          error: "Book not found",
        });
      }

      if (!bookResponse.ok) {
        return res.status(502).json({
          error: "Books service error",
        });
      }
    }

    // walidacja quantity
    if (quantity !== undefined) {
      if (!Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({
          error: "Invalid quantity",
        });
      }
    }

    if (bookId !== undefined) {
      order.bookId = bookId;
    }

    if (quantity !== undefined) {
      order.quantity = quantity;
    }
    await order.save();

    res.status(200).json({
      message: "Order updated successfully",
      order: {
        id: order.id,
        userId: order.userId,
        bookId: order.bookId,
        quantity: order.quantity,
      },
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
    console.log("Database connected!");

    app.listen(PORT, () => {
      console.log(`Orders service running at http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database error:", error);
  });
