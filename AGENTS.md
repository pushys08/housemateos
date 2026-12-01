## Project rules
- Household data is read in the browser with the generated client under RLS scoped by `user_household_ids()`; multi-row writes (expenses+splits, settle up, chore completion/rotation, join/create household) go through SECURITY DEFINER RPCs so they stay atomic and validated.
- Activity feed and notifications are written by DB triggers/RPCs, never by client inserts, so they can't be spoofed.
- Money maths lives in `src/lib/split.ts` (integer pence) with tests beside it.
