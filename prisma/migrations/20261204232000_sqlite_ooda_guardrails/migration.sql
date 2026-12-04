-- Enforce Hub Guardrails at the SQLite database layer (parity with PostgreSQL CHECK constraints):
-- 1. No Self-Review: builder_role must never equal reviewer_role
-- 2. Circuit Breaker: rework_iteration_count must stay between 0 and 3

CREATE TRIGGER IF NOT EXISTS trg_ooda_tasks_guardrails_insert
BEFORE INSERT ON ooda_tasks
FOR EACH ROW
BEGIN
  SELECT CASE
    WHEN NEW.builder_role = NEW.reviewer_role THEN
      RAISE(ABORT, 'No Self-Review violated: builder_role must differ from reviewer_role')
    WHEN NEW.rework_iteration_count < 0 OR NEW.rework_iteration_count > 3 THEN
      RAISE(ABORT, 'Circuit Breaker violated: rework_iteration_count must be between 0 and 3')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_ooda_tasks_guardrails_update
BEFORE UPDATE ON ooda_tasks
FOR EACH ROW
BEGIN
  SELECT CASE
    WHEN NEW.builder_role = NEW.reviewer_role THEN
      RAISE(ABORT, 'No Self-Review violated: builder_role must differ from reviewer_role')
    WHEN NEW.rework_iteration_count < 0 OR NEW.rework_iteration_count > 3 THEN
      RAISE(ABORT, 'Circuit Breaker violated: rework_iteration_count must be between 0 and 3')
  END;
END;
