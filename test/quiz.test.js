// Run with: npm test
const { test, before, after } = require("node:test");
const assert = require("node:assert");
const app = require("../server");
const { createQuiz, checkQuiz, TIME_LIMIT_SECONDS } = require("../lib/quiz");

// Work out the right answer from the question text, e.g. "7 × 8"
function solve(text) {
  const [a, op, b] = text.split(" ");
  const x = Number(a), y = Number(b);
  return op === "+" ? x + y : op === "−" ? x - y : x * y;
}

test("a quiz has 3 questions and no answers in the browser data", () => {
  const quiz = createQuiz();
  assert.strictEqual(quiz.questions.length, 3);
  assert.ok(!("answers" in quiz));
});

test("all correct answers pass", () => {
  const quiz = createQuiz();
  const result = checkQuiz(quiz.token, quiz.questions.map(solve));
  assert.strictEqual(result.passed, true);
  assert.deepStrictEqual(result.results, [true, true, true]);
});

test("one wrong answer fails", () => {
  const quiz = createQuiz();
  const answers = quiz.questions.map(solve);
  answers[1] = answers[1] + 1;
  const result = checkQuiz(quiz.token, answers);
  assert.strictEqual(result.passed, false);
  assert.deepStrictEqual(result.results, [true, false, true]);
});

test("answers after the time limit fail", () => {
  const start = Date.now();
  const quiz = createQuiz(start);
  const late = start + (TIME_LIMIT_SECONDS + 1) * 1000;
  const result = checkQuiz(quiz.token, quiz.questions.map(solve), late);
  assert.strictEqual(result.passed, false);
  assert.strictEqual(result.timedOut, true);
});

test("a tampered token is rejected", () => {
  const quiz = createQuiz();
  const [payload, sig] = quiz.token.split(".");
  const fake = Buffer.from(JSON.stringify({ answers: [1, 1, 1], issuedAt: Date.now() })).toString("base64url");
  assert.strictEqual(checkQuiz(`${fake}.${sig}`, [1, 1, 1]).ok, false);
  assert.strictEqual(checkQuiz(`${payload}.wrong`, [1, 1, 1]).ok, false);
  assert.strictEqual(checkQuiz("garbage", [1, 1, 1]).ok, false);
});

test("questions are simple and never have negative answers", () => {
  for (let i = 0; i < 500; i++) {
    for (const q of createQuiz().questions) {
      const answer = solve(q);
      assert.ok(Number.isInteger(answer) && answer >= 0 && answer <= 108, q);
    }
  }
});

// ---- HTTP tests against the real server ----
let server, baseUrl;
before(async () => {
  server = app.listen(0);
  await new Promise(r => server.once("listening", r));
  baseUrl = `http://localhost:${server.address().port}`;
});
after(() => server.close());

test("full flow over HTTP: get quiz, answer correctly, pass", async () => {
  const quiz = await (await fetch(`${baseUrl}/api/quiz`)).json();
  const res = await fetch(`${baseUrl}/api/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: quiz.token, answers: quiz.questions.map(solve) }),
  });
  const result = await res.json();
  assert.strictEqual(res.status, 200);
  assert.strictEqual(result.passed, true);
});

test("home page and health check respond", async () => {
  const home = await fetch(`${baseUrl}/`);
  assert.strictEqual(home.status, 200);
  assert.match(await home.text(), /Ready to Drive\?/);
  const health = await (await fetch(`${baseUrl}/health`)).json();
  assert.deepStrictEqual(health, { status: "ok" });
});
