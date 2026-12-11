# PulseOps — Standing Engineering Rules

This document defines mandatory architectural and coding standards for all contributions (human or agent) in this repository.

## 1. Strict Layered Backend Architecture

All backend code in `/server/src` MUST follow this unidirectional dependency flow:

```
routes -> controllers -> services -> repositories -> models
```

- **Routes (`src/routes/`)**: Define HTTP endpoints, apply auth/rate-limit/Zod `validate` middleware, and delegate to controllers. No business logic or database access.
- **Controllers (`src/controllers/`)**: Extract validated inputs (`req.validated`), invoke service methods, and format HTTP responses. **No Mongoose queries or models inside routes or controllers.**
- **Services (`src/services/`)**: Contain business logic, authorization rules, and orchestration across repositories. **No direct `req`/`res` objects or raw Mongoose queries.**
- **Repositories (`src/repositories/`)**: Encapsulate all Mongoose queries, aggregations, and persistence operations.
- **Models (`src/models/`)**: Define Mongoose schemas, virtuals, and indexes only.

## 2. Request Validation

- Every request payload (`body`, `query`, `params`) MUST be validated with `zod` via the reusable `validate` middleware (`src/middleware/validate.js`).
- Validated data is attached to `req.validated` (`{ body, query, params }`). Do not reassign `req.query` directly (Express 5 compatibility).

## 3. Centralized Error Handling

- All errors flow through `src/middleware/errorHandler.js` via `next(err)` and return the canonical envelope:
  ```json
  {
    "error": {
      "code": "ERROR_CODE",
      "message": "Human-readable description",
      "details": null
    }
  }
  ```
- Required error mappings:
  - `ZodError` → `400` (`VALIDATION_ERROR`)
  - Mongoose `CastError` → `400` (`INVALID_ID`)
  - Mongoose `ValidationError` → `400` (`VALIDATION_ERROR`)
  - MongoDB duplicate key (`code === 11000`) → `409` (`CONFLICT`)
  - JWT errors (`JsonWebTokenError`, `TokenExpiredError`) → `401` (`UNAUTHORIZED`)
  - `AppError` → `err.statusCode` (`err.code`)

## 4. Module System & Code Standards

- Use **ES Modules (`"type": "module"`)** across both `server` and `client`. Always include `.js` extensions on relative backend imports.
- Keep code clean, readable, and dependency-minimal. Avoid unused boilerplate, speculative abstractions, or unnecessary packages.
- Never commit `.env` files or secrets; keep `.env.example` up to date when adding environment variables.
