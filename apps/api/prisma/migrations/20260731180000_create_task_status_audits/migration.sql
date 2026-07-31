CREATE TABLE "task_status_audits" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "changed_by_id" UUID NOT NULL,
    "from_status" "TaskStatus" NOT NULL,
    "to_status" "TaskStatus" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "task_status_audits_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "task_status_audits_task_id_created_at_idx"
    ON "task_status_audits"("task_id", "created_at");
CREATE INDEX "task_status_audits_changed_by_id_idx"
    ON "task_status_audits"("changed_by_id");

ALTER TABLE "task_status_audits"
    ADD CONSTRAINT "task_status_audits_task_id_fkey"
    FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "task_status_audits"
    ADD CONSTRAINT "task_status_audits_changed_by_id_fkey"
    FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
