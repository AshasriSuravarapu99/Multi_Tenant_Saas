-- Create task assignees linking table
CREATE TABLE task_assignees (
  task_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (task_id, user_id),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- We'll leave the assigned_to column in the tasks table for now to prevent breaking any existing code that hasn't been fully migrated,
-- but we won't use it going forward.
