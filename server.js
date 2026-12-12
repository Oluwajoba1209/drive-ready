// server.js - Ready to Drive? quiz server
const express = require("express");
const path = require("path");
const { createQuiz, checkQuiz } = require("./lib/quiz");

const app = express();
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));

// Get three new questions
app.get("/api/quiz", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(createQuiz());
});

// Check the answers
app.post("/api/check", (req, res) => {
  const { token, answers } = req.body || {};
  const result = checkQuiz(token, answers);
  if (!result.ok) return res.status(400).json(result);
  res.json(result);
});

// Health check for Azure
app.get("/health", (req, res) => res.json({ status: "ok" }));

// Anything else returns the main page
app.use((req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => console.log(`Ready to Drive? running on http://localhost:${PORT}`));
}

module.exports = app;
