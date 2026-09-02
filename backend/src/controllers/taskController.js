const { v4: uuidv4 } = require("uuid");
const pool = require("../config/database");
const { logAction } = require("../utils/auditLogger");

// API 16: Create Task
const createTask = async (req, res) => {
  try {
    const { projectId } = req.params;
    const {
      title,
      description,
      assignedTo,
      priority = "medium",
      dueDate,
    } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        message: "Task title is required",
      });
    }

    if (!["low", "medium", "high"].includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid priority. Must be low, medium, or high",
      });
    }

    // Get project to verify it exists and get tenant_id
    const projectResult = await pool.query(
      "SELECT * FROM projects WHERE id = $1",
      [projectId]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const project = projectResult.rows[0];

    // Verify user has access to this project's tenant
    if (
      req.user.role !== "super_admin" &&
      req.user.tenantId !== project.tenant_id
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Project does not belong to your tenant.",
      });
    }

    if (req.user.role === "user") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Only tenant admin can create tasks.",
      });
    }

    // If assignedTo is provided, verify users belong to same tenant
    if (assignedTo && Array.isArray(assignedTo)) {
      for (const userId of assignedTo) {
        const assignedUserResult = await pool.query(
          "SELECT tenant_id FROM users WHERE id = $1",
          [userId]
        );

        if (assignedUserResult.rows.length === 0) {
          return res.status(400).json({
            success: false,
            message: `Assigned user ${userId} not found`,
          });
        }

        if (assignedUserResult.rows[0].tenant_id !== project.tenant_id) {
          return res.status(400).json({
            success: false,
            message: "Assigned user does not belong to the same tenant",
          });
        }
      }
    }

    // Create task
    const taskId = uuidv4();
    await pool.query(
      "INSERT INTO tasks (id, project_id, tenant_id, title, description, status, priority, due_date) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
      [
        taskId,
        projectId,
        project.tenant_id,
        title,
        description || null,
        "todo",
        priority,
        dueDate || null,
      ]
    );

    // Insert assignees
    if (assignedTo && Array.isArray(assignedTo)) {
      for (const userId of assignedTo) {
        await pool.query(
          "INSERT INTO task_assignees (task_id, user_id) VALUES ($1, $2)",
          [taskId, userId]
        );
      }
    }

    await logAction(
      project.tenant_id,
      req.user.id,
      "CREATE_TASK",
      "task",
      taskId,
      req.ip
    );

    const taskResult = await pool.query("SELECT * FROM tasks WHERE id = $1", [
      taskId,
    ]);

    const assigneesResult = await pool.query(
      `SELECT u.id, u.full_name as "fullName", u.email 
       FROM users u 
       JOIN task_assignees ta ON u.id = ta.user_id 
       WHERE ta.task_id = $1`,
      [taskId]
    );

    res.status(201).json({
      success: true,
      data: {
        id: taskResult.rows[0].id,
        projectId: taskResult.rows[0].project_id,
        tenantId: taskResult.rows[0].tenant_id,
        title: taskResult.rows[0].title,
        description: taskResult.rows[0].description,
        status: taskResult.rows[0].status,
        priority: taskResult.rows[0].priority,
        assignees: assigneesResult.rows,
        dueDate: taskResult.rows[0].due_date,
        createdAt: taskResult.rows[0].created_at,
      },
    });
  } catch (error) {
    console.error("Create task error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create task",
    });
  }
};

// API 17: List Project Tasks
const listTasks = async (req, res) => {
  try {
    const { projectId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const offset = (page - 1) * limit;
    const status = req.query.status;
    const assignedTo = req.query.assignedTo;
    const priority = req.query.priority;
    const search = req.query.search;

    // Verify project exists and user has access
    const projectResult = await pool.query(
      "SELECT * FROM projects WHERE id = $1",
      [projectId]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const project = projectResult.rows[0];

    if (
      req.user.role !== "super_admin" &&
      req.user.tenantId !== project.tenant_id
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    // Build query
    let query = `SELECT t.* FROM tasks t WHERE t.project_id = $1`;
    const queryParams = [projectId];
    let paramCount = 2;

    if (status) {
      query += ` AND t.status = $${paramCount++}`;
      queryParams.push(status);
    }

    if (assignedTo) {
      query += ` AND EXISTS (SELECT 1 FROM task_assignees ta WHERE ta.task_id = t.id AND ta.user_id = $${paramCount++})`;
      queryParams.push(assignedTo);
    }

    if (req.user.role === "user") {
      query += ` AND EXISTS (SELECT 1 FROM task_assignees ta WHERE ta.task_id = t.id AND ta.user_id = $${paramCount++})`;
      queryParams.push(req.user.id);
    }

    if (priority) {
      query += ` AND t.priority = $${paramCount++}`;
      queryParams.push(priority);
    }

    if (search) {
      query += ` AND t.title ILIKE $${paramCount++}`;
      queryParams.push(`%${search}%`);
    }

    // Get total count
    const countQuery = query.replace("SELECT t.*", "SELECT COUNT(*) as count");
    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].count);

    // Get paginated results (order by priority DESC, then dueDate ASC)
    query += ` ORDER BY 
               CASE t.priority 
                 WHEN 'high' THEN 1 
                 WHEN 'medium' THEN 2 
                 WHEN 'low' THEN 3 
               END,
               t.due_date ASC NULLS LAST
               LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    queryParams.push(limit, offset);

    const tasksResult = await pool.query(query, queryParams);

    // Get assignees for fetched tasks
    const tasks = await Promise.all(
      tasksResult.rows.map(async (task) => {
        const assigneesResult = await pool.query(
          `SELECT u.id, u.full_name as "fullName", u.email 
           FROM users u 
           JOIN task_assignees ta ON u.id = ta.user_id 
           WHERE ta.task_id = $1`,
          [task.id]
        );
        return {
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          assignees: assigneesResult.rows,
          dueDate: task.due_date,
          createdAt: task.created_at,
        };
      })
    );

    res.json({
      success: true,
      data: {
        tasks: tasks,
        total,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          limit,
        },
      },
    });
  } catch (error) {
    console.error("List tasks error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to list tasks",
    });
  }
};

// API 18: Update Task Status
const updateTaskStatus = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { status } = req.body;

    if (!status || !["todo", "in_progress", "completed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Valid status is required (todo, in_progress, or completed)",
      });
    }

    // Get task
    const taskResult = await pool.query("SELECT * FROM tasks WHERE id = $1", [
      taskId,
    ]);

    if (taskResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    const task = taskResult.rows[0];

    // Verify user has access to this task's tenant
    if (
      req.user.role !== "super_admin" &&
      req.user.tenantId !== task.tenant_id
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }



    if (req.user.role === "user") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Only tenant admin can update task status.",
      });
    }

    // Update status
    await pool.query(
      "UPDATE tasks SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
      [status, taskId]
    );

    const updatedTask = await pool.query(
      "SELECT id, status, updated_at FROM tasks WHERE id = $1",
      [taskId]
    );

    res.json({
      success: true,
      data: {
        id: updatedTask.rows[0].id,
        status: updatedTask.rows[0].status,
        updatedAt: updatedTask.rows[0].updated_at,
      },
    });
  } catch (error) {
    console.error("Update task status error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update task status",
    });
  }
};

// API 19: Update Task
const updateTask = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { title, description, status, priority, assignedTo, dueDate } =
      req.body;

    // Get task
    const taskResult = await pool.query("SELECT * FROM tasks WHERE id = $1", [
      taskId,
    ]);

    if (taskResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    const task = taskResult.rows[0];

    // Verify user has access to this task's tenant
    if (
      req.user.role !== "super_admin" &&
      req.user.tenantId !== task.tenant_id
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    if (req.user.role === "user") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Only tenant admin can edit task details.",
      });
    }

    // If assignedTo is provided, verify users belong to same tenant
    if (assignedTo !== undefined) {
      if (Array.isArray(assignedTo)) {
        for (const userId of assignedTo) {
          const assignedUserResult = await pool.query(
            "SELECT tenant_id FROM users WHERE id = $1",
            [userId]
          );

          if (assignedUserResult.rows.length === 0) {
            return res.status(400).json({
              success: false,
              message: `Assigned user ${userId} not found`,
            });
          }

          if (assignedUserResult.rows[0].tenant_id !== task.tenant_id) {
            return res.status(400).json({
              success: false,
              message: "Assigned user does not belong to the same tenant",
            });
          }
        }
      }
    }

    // Build update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (title !== undefined) {
      updates.push(`title = $${paramCount++}`);
      values.push(title);
    }
    if (description !== undefined) {
      updates.push(`description = $${paramCount++}`);
      values.push(description);
    }
    if (status !== undefined) {
      if (!["todo", "in_progress", "completed"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid status",
        });
      }
      updates.push(`status = $${paramCount++}`);
      values.push(status);
    }
    if (priority !== undefined) {
      if (!["low", "medium", "high"].includes(priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid priority",
        });
      }
      updates.push(`priority = $${paramCount++}`);
      values.push(priority);
    }
    if (dueDate !== undefined) {
      updates.push(`due_date = $${paramCount++}`);
      values.push(dueDate);
    }

    if (updates.length > 0) {
      updates.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(taskId);

      await pool.query(
        `UPDATE tasks SET ${updates.join(", ")} WHERE id = $${paramCount}`,
        values
      );
    }

    if (assignedTo !== undefined && Array.isArray(assignedTo)) {
      await pool.query("DELETE FROM task_assignees WHERE task_id = $1", [taskId]);
      for (const userId of assignedTo) {
        await pool.query(
          "INSERT INTO task_assignees (task_id, user_id) VALUES ($1, $2)",
          [taskId, userId]
        );
      }
    }

    if (updates.length === 0 && assignedTo === undefined) {
      return res.status(400).json({
        success: false,
        message: "No valid fields to update",
      });
    }

    await logAction(
      task.tenant_id,
      req.user.id,
      "UPDATE_TASK",
      "task",
      taskId,
      req.ip
    );

    // Get updated task with assignees
    const updatedTaskResult = await pool.query(
      `SELECT * FROM tasks WHERE id = $1`,
      [taskId]
    );
    const updatedTask = updatedTaskResult.rows[0];
    
    const assigneesResult = await pool.query(
      `SELECT u.id, u.full_name as "fullName", u.email 
       FROM users u 
       JOIN task_assignees ta ON u.id = ta.user_id 
       WHERE ta.task_id = $1`,
      [taskId]
    );

    res.json({
      success: true,
      message: "Task updated successfully",
      data: {
        id: updatedTask.id,
        title: updatedTask.title,
        description: updatedTask.description,
        status: updatedTask.status,
        priority: updatedTask.priority,
        assignees: assigneesResult.rows,
        dueDate: updatedTask.due_date,
        updatedAt: updatedTask.updated_at,
      },
    });
  } catch (error) {
    console.error("Update task error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update task",
    });
  }
};

module.exports = {
  createTask,
  listTasks,
  updateTaskStatus,
  updateTask,
};
