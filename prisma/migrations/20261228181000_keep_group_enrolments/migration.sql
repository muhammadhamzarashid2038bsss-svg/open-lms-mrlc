-- The older Groups screens still let one learner join more than one group.
-- Class setup refuses a second active class in application code, and moving a
-- student keeps the old class as history. A database unique index here would
-- break those existing group tests, so it is removed.
DROP INDEX IF EXISTS "enrollments_one_active_learner";
