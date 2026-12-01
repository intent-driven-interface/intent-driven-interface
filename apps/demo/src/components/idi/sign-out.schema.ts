import {
  defineComponentSchema,
  schema,
} from '@intent-driven-interface/backend/component-schemas';

export const signOutTitle = 'Sign out';
export const confirmedSignOutStatus = 'confirmed';
const signOutStatusSchema = schema.enum([confirmedSignOutStatus, 'cancelled']);
export type SignOutStatus = schema.infer<typeof signOutStatusSchema>;

export const signOutSchema = defineComponentSchema({
  title: signOutTitle,
  description:
    'Ask the user to confirm or cancel a sign-out request and record their choice.',
  disableStandaloneOpen: true,

  outputSchema: schema.object({ status: signOutStatusSchema }),
});
