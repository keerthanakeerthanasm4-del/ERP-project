export function registerTeamMemberRoutes({
  app,
  prisma,
  requireAuth,
  userFromAuth,
}) {
  
    // ======================================================
// TEAM MEMBER APIs
// ======================================================
// =========================================================
// GET SELECTED PROJECT DETAILS FOR TEAM MEMBER
// =========================================================

app.get(
  "/api/team-member/projects/:projectId",
  requireAuth,
  async (req, res) => {
    try {
      const user = await userFromAuth(req.auth);

      // Project ID is a STRING in your Prisma schema.
      const projectId = req.params.projectId?.trim();

      if (!projectId) {
        return res.status(400).json({
          success: false,
          message: "Invalid project ID",
        });
      }

      // Verify membership and fetch selected project details.

      const project = await prisma.project.findFirst({
        where: {
          projectId: projectId,

          memberships: {
            some: {
              userId: user.userId,
              endedAt: null,
            },
          },
        },

        include: {

          // -----------------------------------------------
          // TEAM LEAD DETAILS
          // -----------------------------------------------

          teamLeadAssignments: {
            where: {
              membership: {
                is: {
                  endedAt: null,
                },
              },
            },

            orderBy: {
              membershipId: "asc",
            },

            take: 1,

            include: {
              membership: {
                include: {
                  user: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
            },
          },

          // -----------------------------------------------
          // TECHNICAL LEAD DETAILS
          // -----------------------------------------------

          techLeadAssignments: {
            where: {
              membership: {
                is: {
                  endedAt: null,
                },
              },
            },

            orderBy: {
              membershipId: "asc",
            },

            take: 1,

            include: {
              membership: {
                include: {
                  user: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
            },
          },

          // -----------------------------------------------
          // PROJECT PHASE DETAILS
          // -----------------------------------------------

          phases: {
            orderBy: {
              phaseOrder: "asc",
            },

            select: {
              phaseId: true,
              phaseName: true,
              deadline: true,
              status: true,
            },
          },
        },
      });

      // -----------------------------------------------
      // PROJECT NOT FOUND / NOT A MEMBER
      // -----------------------------------------------

      if (!project) {
        return res.status(404).json({
          success: false,
          message:
            "Project not found or you are not an active member of this project",
        });
      }

      // -----------------------------------------------
      // EXTRACT LEAD NAMES FROM DATABASE
      // -----------------------------------------------

      const teamLeadName =
        project.teamLeadAssignments[0]
          ?.membership.user.name || null;

      const techLeadName =
        project.techLeadAssignments[0]
          ?.membership.user.name || null;

      // -----------------------------------------------
      // FINAL RESPONSE
      // -----------------------------------------------

      return res.status(200).json({
        success: true,

        project: {
          projectId: project.projectId,

          projectName: project.projectName,

          description: project.description,

          deadline: project.deadline,

          teamLeadName: teamLeadName,

          techLeadName: techLeadName,

          phases: project.phases.map((phase) => ({
            phaseId: phase.phaseId,
            phaseName: phase.phaseName,
            deadline: phase.deadline,
          })),
        },
      });

    } catch (error) {
      console.error(
        "Team Member Project Details Error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Failed to fetch project details",
      });
    }
  }
);

// 1. GET ASSIGNED TASKS
app.get("/api/team-member/tasks", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    const tasks = await prisma.individualTask.findMany({
      where: {
        assignedToId: user.userId,
      },
      include: {
        task: {
          include: {
            phase: {
              include: {
                project: {
                  include: {
                    memberships: {
                      where: {
                        endedAt: null,
                      },
                      orderBy: {
                        assignedAt: "desc",
                      },
                      include: {
                        user: {
                          select: {
                            name: true,
                          },
                        },
                        teamLead: true,
                        techLead: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        checklistItems: {
          orderBy: {
            itemOrder: "asc",
          },
        },
        submissions: {
          orderBy: {
            submittedAt: "desc",
          },
          include: {
            files: true,
          },
        },
      },
      orderBy: {
        deadline: "asc",
      },
    });

    const totalTasks = tasks.length;

    const completedTasks = tasks.filter(
      task => task.status === "COMPLETED"
    ).length;

    const incompleteTasks = totalTasks - completedTasks;

    const overdueTasks = tasks.filter(
      task =>
        new Date(task.deadline) < new Date() &&
        task.status !== "COMPLETED"
    ).length;

    return res.json({
      success: true,

      stats: {
        totalTasks,
        incompleteTasks,
        completedTasks,
        overdueTasks,
      },

      tasks: tasks.map(task => {
        const phase = task.task.phase;
        const project = phase.project;

        const teamLead = project.memberships.find(
          member => member.teamLead
        );

        const techLead = project.memberships.find(
          member => member.techLead
        );

        return {
          individualTaskId: task.individualTaskId,
          title: task.title,
          description: task.description,
          deadline: task.deadline,
          priority: task.priority,
          status: task.status,

          project: {
            projectId: project.projectId,
            projectName: project.projectName,
            description: project.description,

            teamLeadName: teamLead?.user?.name ?? null,
            techLeadName: techLead?.user?.name ?? null,
          },

          phase: {
            phaseId: phase.phaseId,
            phaseName: phase.phaseName,
          },

          checklistItems: task.checklistItems,
          submissions: task.submissions,
        };
      }),
    });
  } catch (error) {
    console.error("Team Member tasks error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load assigned tasks.",
    });
  }
});


// 2. SAVE CHECKLIST
app.put("/api/team-member/tasks/:taskId/checklist", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    const taskId = Number(req.params.taskId);
    const { items } = req.body || {};

    if (!Number.isInteger(taskId) || taskId < 1 || !Array.isArray(items)) {
      return res.status(400).json({
        success: false,
        message: "A valid task ID and checklist items are required.",
      });
    }

    const task = await prisma.individualTask.findFirst({
      where: {
        individualTaskId: taskId,
        assignedToId: user.userId,
      },
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not assigned to you.",
      });
    }

    const cleanItems = items.map((item) => ({
      title: typeof item?.title === "string" ? item.title.trim() : "",
      isCompleted: Boolean(item?.isCompleted),
      source: item?.source === "AI" ? "AI" : "MANUAL",
    }));

    if (cleanItems.some((item) => !item.title)) {
      return res.status(400).json({
        success: false,
        message: "Checklist item text cannot be empty.",
      });
    }

    const savedItems = await prisma.$transaction(async (tx) => {
      await tx.taskChecklistItem.deleteMany({
        where: { individualTaskId: taskId },
      });

      if (cleanItems.length) {
        await tx.taskChecklistItem.createMany({
          data: cleanItems.map((item, index) => ({
            individualTaskId: taskId,
            createdById: user.userId,
            updatedById: user.userId,
            itemOrder: index + 1,
            title: item.title,
            isCompleted: item.isCompleted,
            completedAt: item.isCompleted ? new Date() : null,
            source: item.source,
          })),
        });
      }

      // Reset the previous review when the checklist is saved.
      await tx.individualTask.update({
        where: { individualTaskId: taskId },
        data: {
          checklistReviewStatus: "PENDING",
          checklistReviewFeedback: null,
          checklistReviewedAt: null,
          checklistReviewedById: null,
        },
      });

      return tx.taskChecklistItem.findMany({
        where: { individualTaskId: taskId },
        orderBy: { itemOrder: "asc" },
      });
    });

    return res.json({
      success: true,
      items: savedItems,
    });
  } catch (error) {
    console.error("Save Team Member checklist:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to save checklist.",
    });
  }
});


// 3. SUBMIT TASK
app.post("/api/team-member/tasks/:taskId/submissions", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    const taskId = Number(req.params.taskId);

    if (!Number.isInteger(taskId) || taskId < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const task = await prisma.individualTask.findFirst({
      where: {
        individualTaskId: taskId,
        assignedToId: user.userId,
      },
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    const { fileName, fileType, fileData, description } = req.body || {};

    const match =
      typeof fileData === "string" &&
      fileData.match(/^data:[^,]*;base64,([A-Za-z0-9+/]+={0,2})$/);

    if (typeof fileName !== "string" || !fileName.trim() || !match) {
      return res.status(400).json({
        success: false,
        message: "Choose a valid file.",
      });
    }

    const fileSize = Buffer.from(match[1], "base64").length;

    if (fileSize > 3 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: "File must be 3 MB or smaller.",
      });
    }

    const submission = await prisma.$transaction(async (tx) => {
      const created = await tx.submission.create({
        data: {
          individualTaskId: taskId,
          submittedById: user.userId,
          description:
            typeof description === "string"
              ? description.slice(0, 2000)
              : null,
          files: {
            create: {
              fileName: fileName.slice(0, 255),
              fileType:
                typeof fileType === "string"
                  ? fileType
                  : "application/octet-stream",
              fileSize,
              fileUrl: fileData,
            },
          },
        },
      });

      // Update the task status after submission.
      await tx.individualTask.update({
        where: { individualTaskId: taskId },
        data: { status: "SUBMITTED" },
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      submission,
    });
  } catch (error) {
    console.error("Submission save error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to save submission.",
    });
  }
});


// 4. GET INDIVIDUAL TASK SUBMISSION HISTORY
app.get(
  "/api/team-member/tasks/:taskId/submission-history",
  requireAuth,
  async (req, res) => {
    try {
      const user = await userFromAuth(req.auth);

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "User not found.",
        });
      }

      const taskId = Number(req.params.taskId);

      if (!Number.isInteger(taskId) || taskId < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid task ID.",
        });
      }

      const task = await prisma.individualTask.findFirst({
        where: {
          individualTaskId: taskId,
          assignedToId: user.userId,
        },
      });

      if (!task) {
        return res.status(404).json({
          success: false,
          message: "Task not found or not assigned to you.",
        });
      }

      const submissions = await prisma.submission.findMany({
        where: {
          individualTaskId: taskId,
          submittedById: user.userId,
        },
        include: {
          files: true,
          reviews: {
            include: {
              reviewerUser: {
                select: { userId: true, name: true },
              },
              reviewerPL: {
                select: { accountId: true, name: true },
              },
            },
            orderBy: { reviewedAt: "desc" },
          },
        },
        orderBy: { submittedAt: "desc" },
      });

      return res.json({
        success: true,
        taskId,
        totalSubmissions: submissions.length,
        submissions,
      });
    } catch (error) {
      console.error("Submission history error:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to fetch submission history.",
      });
    }
  }
);


// 5. GET ALL SUBMISSION HISTORY
app.get("/api/team-member/submission-history", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    const tasks = await prisma.individualTask.findMany({
      where: {
        assignedToId: user.userId,
        submissions: {
          some: { submittedById: user.userId },
        },
      },
      include: {
        task: {
          include: {
            phase: {
              include: { project: true },
            },
          },
        },
        submissions: {
          where: { submittedById: user.userId },
          orderBy: { submittedAt: "desc" },
          include: {
            files: true,
            reviews: {
              orderBy: { reviewedAt: "desc" },
              include: {
                reviewerUser: {
                  select: { userId: true, name: true },
                },
                reviewerPL: {
                  select: { accountId: true, name: true },
                },
              },
            },
          },
        },
      },
      orderBy: { deadline: "asc" },
    });

    return res.json({
      success: true,
      tasks: tasks.map((task) => ({
        individualTaskId: task.individualTaskId,
        title: task.title,
        projectName: task.task?.phase?.project?.projectName || "",
        submissions: task.submissions,
      })),
    });
  } catch (error) {
    console.error("Team Member submission history error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load submissions.",
    });
  }
});


// 6. GET TEAM MEMBER PROFILE
app.get("/api/team-member/profile", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.json({
      success: true,
      profile: {
        userId: user.userId,
        name: user.name,
        email: user.email,
        usn: user.usn,

        // Frontend expects a department name string.
        department: user.department.name,

        profileImage: user.profileImage,
      },
    });
  } catch (error) {
    console.error("Team Member profile error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load profile.",
    });
  }
});


// 7. UPDATE TEAM MEMBER PROFILE
app.put("/api/team-member/profile", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    const {
      name,
      email,
      usn,
      department,
      profileImage,
    } = req.body || {};

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof department !== "string" ||
      !department.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and department are required.",
      });
    }

    if (usn !== undefined && usn !== null && typeof usn !== "string") {
      return res.status(400).json({
        success: false,
        message: "USN must be text.",
      });
    }

    if (
      profileImage !== undefined &&
      profileImage !== null &&
      typeof profileImage !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Profile image must be text or null.",
      });
    }

    const departmentRecord = await prisma.department.findUnique({
      where: { name: department.trim() },
    });

    if (!departmentRecord) {
      return res.status(400).json({
        success: false,
        message: "Department was not found.",
      });
    }

    const updatedUser = await prisma.user.update({
      where: { userId: user.userId },
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        usn: usn?.trim().toUpperCase() || null,
        departmentId: departmentRecord.departmentId,
        ...(profileImage !== undefined ? { profileImage } : {}),
      },
      include: { department: true },
    });

    return res.json({
      success: true,
      message: "Profile updated.",
      profile: {
        userId: updatedUser.userId,
        name: updatedUser.name,
        email: updatedUser.email,
        usn: updatedUser.usn,
        department: updatedUser.department.name,
        profileImage: updatedUser.profileImage,
      },
    });
  } catch (error) {
    console.error("Update Team Member profile:", error);

    return res.status(error.code === "P2002" ? 409 : 500).json({
      success: false,
      message:
        error.code === "P2002"
          ? "That email or USN is already in use."
          : "Unable to update profile.",
    });
  }
});


// 8. GET TEAM MEMBER NOTIFICATIONS
app.get("/api/team-member/notifications", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    const notifications = await prisma.notification.findMany({
      where: { recipientId: user.userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        project: {
          select: { projectName: true },
        },
      },
    });

    return res.json({
      success: true,
      notifications,
    });
  } catch (error) {
    console.error("Load Team Member notifications:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load notifications.",
    });
  }
});


// 9. MARK ONE NOTIFICATION AS READ
app.patch(
  "/api/team-member/notifications/:notificationId/read",
  requireAuth,
  async (req, res) => {
    try {
      const user = await userFromAuth(req.auth);

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "User not found.",
        });
      }

      const notificationId = Number(req.params.notificationId);

      if (!Number.isInteger(notificationId) || notificationId < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid notification ID.",
        });
      }

      const result = await prisma.notification.updateMany({
        where: {
          notificationId,
          recipientId: user.userId,
        },
        data: { readAt: new Date() },
      });

      if (!result.count) {
        return res.status(404).json({
          success: false,
          message: "Notification not found.",
        });
      }

      return res.json({ success: true });
    } catch (error) {
      console.error("Mark Team Member notification read:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update notification.",
      });
    }
  }
);


// 10. MARK ALL NOTIFICATIONS AS READ
app.patch(
  "/api/team-member/notifications/read-all",
  requireAuth,
  async (req, res) => {
    try {
      const user = await userFromAuth(req.auth);

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "User not found.",
        });
      }

      await prisma.notification.updateMany({
        where: {
          recipientId: user.userId,
          readAt: null,
        },
        data: { readAt: new Date() },
      });

      return res.json({ success: true });
    } catch (error) {
      console.error("Mark all Team Member notifications read:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update notifications.",
      });
    }
  }
);
}