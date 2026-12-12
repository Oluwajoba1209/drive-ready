// lib/quiz.js - creates the three maths questions and checks the answers.
//
// The answers never go to the browser. Instead, the server sends a signed
// "token" holding the answers and the time the quiz was created. The signature
// (HMAC) means nobody can read or change it without the secret. Because of
// that, the server doesn't need to remember anything between requests.

const crypto = require("crypto");

const NUM_QUESTIONS = 3;
const TIME_LIMIT_SECONDS = 60;

// Use a fixed secret in production (set SESSION_SECRET in Azure App Settings).
// If none is set, a random one is created at start-up. That is fine for one
// server, but tokens stop working after a restart or across several instances.
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

function randomInt(min, max) {
  return crypto.randomInt(min, max + 1);
}

// One simple question: addition, subtraction or multiplication
function makeQuestion() {
  const type = randomInt(0, 2);
  if (type === 0) {
    const a = randomInt(10, 60), b = randomInt(10, 40);
    return { text: `${a} + ${b}`, answer: a + b };
  }
  if (type === 1) {
    const a = randomInt(30, 99), b = randomInt(5, 29);
    return { text: `${a} − ${b}`, answer: a - b }; // never negative
  }
  const a = randomInt(2, 12), b = randomInt(2, 9);
  return { text: `${a} × ${b}`, answer: a * b };
}

function sign(data) {
  return crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
}

function createQuiz(now = Date.now()) {
  const questions = Array.from({ length: NUM_QUESTIONS }, makeQuestion);
  const payload = Buffer.from(
    JSON.stringify({ answers: questions.map(q => q.answer), issuedAt: now })
  ).toString("base64url");

  return {
    questions: questions.map(q => q.text), // only the text goes to the browser
    token: `${payload}.${sign(payload)}`,
    timeLimitSeconds: TIME_LIMIT_SECONDS,
  };
}

function checkQuiz(token, userAnswers, now = Date.now()) {
  if (typeof token !== "string" || !token.includes(".")) {
    return { ok: false, error: "Invalid quiz. Please start again." };
  }

  const [payload, signature] = token.split(".");
  const expected = sign(payload);
  if (
    !signature ||
    signature.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  ) {
    return { ok: false, error: "Invalid quiz. Please start again." };
  }

  const { answers, issuedAt } = JSON.parse(Buffer.from(payload, "base64url").toString());

  const secondsTaken = (now - issuedAt) / 1000;
  if (secondsTaken > TIME_LIMIT_SECONDS) {
    return { ok: true, passed: false, timedOut: true, results: answers.map(() => false) };
  }

  if (!Array.isArray(userAnswers) || userAnswers.length !== answers.length) {
    return { ok: false, error: "Please answer all three questions." };
  }

  const results = answers.map((correct, i) => {
    const given = String(userAnswers[i]).trim();
    return given !== "" && Number(given) === correct;
  });

  return {
    ok: true,
    passed: results.every(Boolean),
    timedOut: false,
    results,
    secondsTaken: Math.round(secondsTaken),
  };
}

module.exports = { createQuiz, checkQuiz, TIME_LIMIT_SECONDS };
