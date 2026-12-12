# Ready to Drive?

Answer three quick maths questions within 60 seconds. Get all three right and the app tells you
you're in the right frame of mind to drive. Get one wrong and you get three new questions.

> Just for fun. This quiz can't tell whether someone has had alcohol or drugs or is too tired to drive.

## How it works

- `GET /api/quiz`: the server creates 3 random sums (+, −, ×) and returns **only the question text**
  plus a signed token. The answers stay inside the token, protected by an HMAC signature, so they
  can't be read or faked from the browser.
- `POST /api/check` with `{ token, answers }`: the server checks the signature, the 60-second limit
  and each answer.
- The server stores nothing between requests, so it works on any number of Azure instances
  (as long as `SESSION_SECRET` is set).

## Project structure

```
.
├── .github/workflows/azure-webapp.yml   # CI/CD: test + deploy to Azure on push to main
├── lib/quiz.js                          # Question generation and answer checking
├── public/index.html                    # Front-end
├── test/quiz.test.js                    # Tests
├── server.js                            # Express server and API routes
├── package.json
└── package-lock.json
```

## Run locally

```bash
npm install
npm start        # http://localhost:3000
npm test
```

## Configuration

| Setting          | Purpose                                                                 |
|------------------|-------------------------------------------------------------------------|
| `PORT`           | Set automatically by Azure. Defaults to 3000 locally.                   |
| `SESSION_SECRET` | Long random string used to sign quiz tokens. Set it in Azure App Settings. |

To change the number of questions or the time limit, edit `NUM_QUESTIONS` and `TIME_LIMIT_SECONDS`
in `lib/quiz.js`. If you change the number of questions, also update the "Please answer all three
questions" error message there and the "of 3 correct" text in `public/index.html`.

## Deploy (GitHub Actions -> Azure App Service)

1. Create an Azure Web App: **Publish: Code**, **Runtime stack: Node 22 LTS**, **OS: Linux**.
2. Edit `AZURE_WEBAPP_NAME` in `.github/workflows/azure-webapp.yml`.
3. Download the publish profile from the Web App's Overview page
   (enable *SCM Basic Auth Publishing Credentials* under Configuration > General settings if the button is disabled).
4. Add it as a GitHub Actions secret named `AZURE_WEBAPP_PUBLISH_PROFILE`.
5. In the Web App, add an environment variable `SESSION_SECRET` with a long random value
   (generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
6. Push to `main`.
