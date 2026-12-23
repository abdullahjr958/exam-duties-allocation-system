-- Published versions, duty snapshots and audit rows are append-only.
-- A separate new publication is the only supported revision operation.
CREATE FUNCTION reject_history_mutation() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Published rosters and audit history are immutable' USING ERRCODE = '55000';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "PublishedVersion_immutable"
BEFORE UPDATE OR DELETE OR TRUNCATE ON "PublishedVersion"
FOR EACH STATEMENT EXECUTE FUNCTION reject_history_mutation();

CREATE TRIGGER "PublishedDuty_immutable"
BEFORE UPDATE OR DELETE OR TRUNCATE ON "PublishedDuty"
FOR EACH STATEMENT EXECUTE FUNCTION reject_history_mutation();

CREATE TRIGGER "AuditEntry_immutable"
BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditEntry"
FOR EACH STATEMENT EXECUTE FUNCTION reject_history_mutation();
