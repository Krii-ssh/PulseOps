/**
 * Validate `req.body`, `req.query`, and/or `req.params` with Zod schemas.
 * Attaches parsed values to `req.validated` without mutating `req.query` (Express 5 safe).
 *
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
export function validate(schemas) {
  return async (req, _res, next) => {
    try {
      const validated = {};

      if (schemas.body) {
        validated.body = await schemas.body.parseAsync(req.body);
      }
      if (schemas.query) {
        validated.query = await schemas.query.parseAsync(req.query);
      }
      if (schemas.params) {
        validated.params = await schemas.params.parseAsync(req.params);
      }

      req.validated = validated;
      next();
    } catch (err) {
      next(err);
    }
  };
}
