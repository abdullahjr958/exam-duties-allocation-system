-- Auxiliary data for the official Socket.IO PostgreSQL adapter.
-- Its cleanup deletes only temporary transport attachments, never roster history.
CREATE TABLE "socket_io_attachments" (
  "id" BIGSERIAL PRIMARY KEY,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "payload" BYTEA NOT NULL
);
CREATE INDEX "socket_io_attachments_created_at_idx" ON "socket_io_attachments"("created_at");
