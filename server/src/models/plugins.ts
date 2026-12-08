import type { Schema } from 'mongoose';

/** Consistent JSON output: `id` instead of `_id`, no `__v`. */
export function toJSONPlugin(schema: Schema) {
  schema.set('toJSON', {
    versionKey: false,
    virtuals: true,
    transform: (_doc, ret: Record<string, unknown>) => {
      ret.id = String(ret._id);
      delete ret._id;
      return ret;
    },
  });
}
