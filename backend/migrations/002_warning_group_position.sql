-- Which group a warning is about (1-based, matches groups.position). NULL for member-level warnings
-- that aren't tied to a group, such as preference_ignored.
ALTER TABLE pairing_warnings ADD COLUMN group_position integer CHECK (group_position > 0);
