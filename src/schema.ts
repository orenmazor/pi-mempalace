/**
 * Hand-rolled JSON Schema objects instead of the `typebox` builder.
 *
 * pi's tool-calling machinery only needs a JSON-Schema-shaped plain object at
 * runtime — `typebox`'s `Type.Object()` exists for TypeScript type inference
 * convenience (`Static<typeof schema>`), not because pi requires its
 * specific object shape. Writing the schema by hand costs a little type
 * safety (params are `any` in `execute`) and buys a genuinely dependency-free
 * install: verified against a clean `node_modules`-free run of this exact
 * pattern before adopting it here.
 *
 * `as any` below documents that we're intentionally bypassing typebox's
 * `TSchema` type, not fighting a real type error.
 */
export type JSONSchema = Record<string, unknown>;

export function schema(def: JSONSchema): any {
  return def as any;
}
