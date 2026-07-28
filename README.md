# Filmporte Ticket API By Azu Chukwuemeka

Filmporte is a backend assessment for filmporte which is for a movie ticketing platform. Producers create and manage movies, viewers browse published movies and buy tickets for them. It is built with NestJS, TypeORM and Postgres, with JWT based authentication and role based access control.

This README document covers how the application works, how to run it running locally, the environment variables needed, how the migration file works, and a documentation of the API.

## How the application works

There are two kinds of users, PRODUCER and VIEWER, and the role is set once at registration and used everywhere to decide what a user is allowed to do.

A producer can create movies, edit or delete their own movies, and see who has purchased tickets to them. A movie is not visible to viewers until the producer marks it as published. Viewers can browse published movies and buy a ticket for any of them. A viewer can only buy one ticket per movie, trying to buy a second one for the same movie is rejected.

Authentication is handled with a standard access token and refresh token pair. You register or log in and get back both tokens. The access token is short lived and gets sent as a Bearer token on every request that needs authentication. The refresh token is longer lived and is only used to get a new access token once the old one expires, or to log out by revoking it. Refresh tokens are stored hashed in the database and rotated on every use, so if an old refresh token is reused after it has already been rotated, every refresh token for that user gets revoked as a precaution.

Every endpoint that touches user data is guarded, most routes require a valid access token, and some are additionally restricted to a specific role. Public routes, such as browsing movies, are explicitly marked as public so nobody has to guess which ones need a token.

Every successful response is wrapped in the same shape, so consumers of the API do not have to guess what a response looks like based on which endpoint they called:

```json
{
  "success": true,
  "data": { }
}
```

Paginated endpoints add a meta block with pagination details:

```json
{
  "success": true,
  "data": [ ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 42,
    "totalPages": 5
  }
}
```

Errors follow the same idea, always`{ "success": false, "error": { ... } }`, with a readable error code so a frontend or anyone interested in consuming these API's can know what to expect instead of constantly trying to debug and log.

## Instructions to setup the application

You will need Node 22 and a Postgres database, either a local instance or something like Neon from vercel which i personally like to use in order to ease the load from my computer if resources are a challenge.

Clone the repo, then install dependencies:

```bash
npm install
```

Copy the example environment file and fill in your own values:

```bash
cp .env.example .env
```

## Environment variables

These all live in `.env` at the project root. `NODE_ENV`, `PORT`, and a few others have sane defaults if left out, but `DATABASE_URL` and the two JWT secrets are required, the app will refuse to start without them.

| Variable | Required | Default | Notes |
|---|---|---|---|
| `NODE_ENV` | no | development | development, production, or test |
| `PORT` | no | 3000 | port the server listens on |
| `DATABASE_URL` | yes | none | full Postgres connection string |
| `JWT_ACCESS_SECRET` | yes | none | signing secret for access tokens |
| `JWT_ACCESS_EXPIRES_IN` | no | 15m | access token lifetime |
| `JWT_REFRESH_SECRET` | yes | none | signing secret for refresh tokens |
| `JWT_REFRESH_EXPIRES_IN` | no | 7d | refresh token lifetime |
| `BCRYPT_SALT_ROUNDS` | no | 12 | cost factor for password hashing |
| `CORS_ORIGIN` | no | * | allowed origin for CORS |

for the refresh and access token two different random strings are usually preferred over a duplicated secret, example also written in the .env.example file.

## Database migrations

Schema changes go through TypeORM migrations, not auto sync. `synchronize` is deliberately turned off everywhere, including in production, so nothing about the schema changes unless a migration says so. This keeps changes reviewable and reproducible instead of relying on TypeORM guessing what changed.

To run the migrations against whatever database you set your database url too:

```bash
npm run migration:run
```

If you need to roll one back (for simplicity in this application i have only migration file):

```bash
npm run migration:revert
```

And if you have made changes to an entity and want TypeORM to generate a new migration file:

```bash
npm run migration:generate -- src/database/migrations/[yourname]
```

## Running the project

Development, with hot reload:

```bash
npm run start:dev
```

Plain start, no watch:

```bash
npm run start
```

For a production style run, build first, then start from the compiled output:

```bash
npm run build
npm run start:prod
```

Once running, the API is mounted under `/api/v1`, so a local dev server is at `http://localhost:3000/api/v1`. Interactive Swagger docs are served at `http://localhost:3000/api/docs`, with a working "Authorize" button so you can paste in an access token and try authenticated endpoints straight from the browser.

There is also a Dockerfile and docker-compose.yml in this repo if you would rather run everything in containers, that is covered separately since it is its own topic.

## API documentation

All routes below are prefixed with `/api/v1`. Auth column shows whether a Bearer access token is required, and if a specific role is required beyond just being logged in.

### Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | /auth/register | none | Create an account as either a PRODUCER or a VIEWER |
| POST | /auth/login | none | Log in with email and password |
| POST | /auth/refresh | none | Exchange a refresh token for a new access and refresh token pair |
| POST | /auth/logout | token | Revoke the given refresh token |
| GET | /auth/me | token | Return the currently authenticated user |

Register and login both return the same shape, an access token, a refresh token, and the user object.

### Movies

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | /movies | PRODUCER | Create a movie |
| GET | /movies/mine | PRODUCER | List your own movies, published or not |
| GET | /movies/mine/:id | PRODUCER | Get one of your own movies by id |
| PATCH | /movies/mine/:id | PRODUCER | Update one of your own movies |
| DELETE | /movies/mine/:id | PRODUCER | Delete one of your own movies |
| GET | /movies | none | List published movies, with optional filters |
| GET | /movies/:id | none | Get a single published movie by id |

The public list endpoint supports pagination through `page` and `limit`, and filtering by `title`, `minPrice`, and `maxPrice`. Only published movies show up here, unpublished movies are only visible to the producer that owns them through the `/movies/mine` routes.

### Purchases

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | /purchases | VIEWER | Buy a ticket for a movie |
| GET | /purchases/mine | VIEWER | List your own purchases |
| GET | /purchases/producer | PRODUCER | List purchases made on your movies |

The producer purchases endpoint can be filtered by `movieId` to see who bought tickets for a specific movie.

## Something worth mentioning about the purchasing layer (also done this way for simplicity)

There is no payment processor in this project, and there is no card, wallet, or amount field on the purchase endpoint. A viewer only sends a `movieId`. this backend looks that movie up, reads its `ticketPrice` from the database at that exact moment, and stores that value on the purchase as `amountPaid`. The price the client thinks a movie costs is never trusted, and there is no way for a request to claim a different price than what is actually in the movies table.

This also means a purchase captures the price at the time it was made. If a producer changes the ticket price after someone already bought a ticket, that earlier purchase still shows the price that was paid at the time, it does not retroactively change. Think of it less as a payment integration and more as a ticket reservation with a price snapshot baked in, which is really what the assessment was asking for rather than a full checkout flow.

Duplicate purchases are also blocked at the database level with a unique constraint on viewer and movie together, not just in application code, so even under a race condition two simultaneous requests cannot both succeed in buying the same movie twice for the same viewer.

## Why DTOs are used everywhere

Every endpoint that accepts a body or returns data goes through a DTO rather than passing entities around directly. There are two things this buys.

On the way in, DTOs paired with class-validator decorators mean every field on an incoming request is validated before it ever touches a service or the database. Combined with `forbidNonWhitelisted` on the global validation pipe, this means any field the DTO does not explicitly declare gets stripped, or the request gets rejected outright if it is unknown. That closes the door on mass assignment style bugs, where a client could otherwise sneak in a field like `role` or `producerId` on a request and have it silently accepted because the underlying entity happens to have a column with that name.

On the way out, DTOs decide exactly what shape gets sent back to the client, built with a `fromEntity` static method rather than returning the TypeORM entity as is. This keeps the API contract stable even if the entity grows new internal columns later, and it means sensitive or irrelevant fields on an entity never end up in a response just because they exist on the model.

## Why select false is added to the password hash on some return endpoints

The `passwordHash` column on the user entity is marked `select: false`, so by default any normal query for a user does not pull that column back at all, it is simply absent from the result. This is the safe default i chose.

There is one place this is intentionally changed, the login lookup in the users service explicitly does `addSelect('user.passwordHash')` on the query, because bcrypt needs the hash to compare it against the submitted password. So if you go looking at the user object right after that specific query, the hash will actually be there in memory for that brief moment during authentication. That is expected and required for login to work.

The `UserDto.fromEntity` method only copies over the fields it explicitly lists, id, email, name, role, createdAt, so even if a hash happened to be present on the entity in memory, it never gets serialized out to the client. The `@Exclude()` decorator on the entity field is a second layer of protection against the same thing if the raw entity were ever accidentally returned somewhere instead of the DTO. Worth keeping in mind if you are extending the users module later, always return through a DTO, never return the entity directly.

## Project structure for easy understanding

Feature code lives under `src/modules`, one folder per domain area, auth, users, movies, purchases, each with its own controller, service, DTOs, and entity. Shared building blocks live under `src/common`, guards, interceptors, filters, decorators, and the audit logging module, so cross cutting concerns are not duplicated across modules.

A few things to know if you are going to be working in this codebase either by cloning or forking it (yes you are allowed to lol):

Guards are applied globally, `JwtAuthGuard` and `RolesGuard` run on every request by default, routes are protected unless explicitly marked with the `@Public()` decorator, which flips the model from remembering to protect a route to remembering to open one up, the safer default.

Every request and response gets logged through `LoggingInterceptor`, and unhandled exceptions are normalized into the same error envelope through `HttpExceptionFilter`, so error handling is consistent instead of ad hoc per controller.

There is an audit module listening for domain events, registration, login attempts, purchases, and so on, emitted through the event emitter rather than called directly from services, which keeps the audit logging decoupled from the business logic that triggers it.

Tests can be run with:

```bash
npm run test
npm run test:e2e
npm run test:cov
```

Linting and formatting:

```bash
npm run lint
npm run format
```