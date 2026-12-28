import "dotenv/config";
import express from "express";
import cors from "cors";
import os from "node:os";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { PrismaClient } from "./generated/prisma/index.js";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const app = express();
const PORT = Number(process.env.PORT || 5000);
const JWT_SECRET = process.env.JWT_SECRET;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const { Pool } = pg;

if (!JWT_SECRET) {
  console.error("ERROR: JWT_SECRET is missing in backend/.env");
  process.exit(1);
}

const allowedFrontendOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...Object.values(os.networkInterfaces()).flatMap((interfaces) =>
    (interfaces || [])
      .filter((address) => (address.family === "IPv4" || address.family === 4) && !address.internal)
      .map((address) => `http://${address.address}:5173`)
  ),
  ...(process.env.FRONTEND_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean),
]);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedFrontendOrigins.has(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
}));
app.use(express.json({ limit: "5mb" }));

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

function signUser(user, role = "STUDENT") {
  return jwt.sign({ userId: user.userId, role }, JWT_SECRET, { expiresIn: "1d" });
}

function signProjectLead(account) {
  return jwt.sign({ accountId: account.accountId, role: "PROJECT_LEAD" }, JWT_SECRET, { expiresIn: "1d" });
}

function readToken(req) {
  const value = req.headers.authorization || "";
  if (!value.startsWith("Bearer ")) return null;
  try { return jwt.verify(value.slice(7), JWT_SECRET); } catch { return null; }
}

async function userFromAuth(auth) {
  const id = Number(auth?.userId ?? auth?.user_id);
  if (!Number.isInteger(id) || id < 1) return null;
  return prisma.user.findUnique({
    where: { userId: id },
    include: { hodAppointment: true, department: true },
  });
}

async function projectLeadFromAuth(auth) {
  const id = Number(auth?.accountId ?? auth?.project_lead_account_id);
  if (!Number.isInteger(id) || id < 1) return null;
  return prisma.projectLeadAccount.findUnique({
    where: { accountId: id },
    include: { department: true },
  });
}

function requireAuth(req, res, next) {
  const auth = readToken(req);
  if (!auth) return res.status(401).json({ message: "Please log in to continue." });
  req.auth = auth;
  next();
}

async function requireHod(req, res, next) {
  const auth = readToken(req);
  if (!auth) return res.status(401).json({ message: "Authentication required" });
  try {
    const user = await userFromAuth(auth);
    if (!user?.hodAppointment) return res.status(403).json({ message: "HOD access only" });
    req.auth = auth;
    req.hodUser = user;
    req.hod = user.hodAppointment;
    next();
  } catch (error) {
    console.error("Verify HOD access:", error);
    res.status(500).json({ message: "Unable to verify HOD access." });
  }
}

function requireProjectLead(req, res, next) {
  const auth = readToken(req);
  if (!auth) return res.status(401).json({ message: "Authentication required" });
  req.auth = auth;
  next();
}

async function resolveProjectLeadAccountId(auth) {
  const lead = await projectLeadFromAuth(auth);
  return lead?.accountId ?? null;
}

async function defaultDepartmentId() {
  const department = await prisma.department.findFirst({
    orderBy: { departmentId: "asc" },
  });
  if (department) return department.departmentId;
  const created = await prisma.department.create({ data: { name: "CSE" } });
  return created.departmentId;
}

function publicUser(user, role = "STUDENT") {
  return {
    user_id: user.userId,
    name: user.name,
    usn: user.usn,
    email: user.email,
    phone: user.phone,
    department: user.department?.name,
    role,
  };
}

function publicProject(project) {
  return {
    project_id: project.projectId,
    project_name: project.projectName,
    description: project.description,
    start_date: project.startDate,
    deadline: project.deadline,
    status: project.status,
    created_at: project.createdAt,
    departmentId: project.departmentId,
    projectLeadAccountId: project.projectLeadAccountId,
  };
}

function roleForMembership(member) {
  if (member.techLead) return "TECH_LEAD";
  if (member.teamLead) return "TEAM_LEAD";
  if (member.teamMember) return "TEAM_MEMBER";
  return "UNASSIGNED";
}

async function attachRole(tx, membership, role) {
  const model = role === "TECH_LEAD"
    ? tx.techLead
    : role === "TEAM_LEAD"
      ? tx.teamLead
      : tx.teamMember;

  const data = {
    membershipId: membership.membershipId,
    projectId: membership.projectId,
  };

  await model.create({ data });
}

function meetingView(meeting) {
  const localParts = (value) => {
    const local = new Date(value.getTime() + 330 * 60 * 1000).toISOString();
    return { date: local.slice(0, 10), time: local.slice(11, 16) };
  };

  const start = localParts(meeting.startAt);
  const end = localParts(meeting.endAt);

  return {
    ...meeting,
    meeting_id: meeting.meetingId,
    project_id: meeting.projectId,
    date: start.date,
    startTime: start.time,
    endTime: end.time,
    projectName: meeting.project?.projectName || "Department meeting",
    status: meeting.status === "APPROVED"
      ? "Approved"
      : meeting.status[0] + meeting.status.slice(1).toLowerCase(),
  };
}

app.get("/api/health", (_req, res) =>
  res.json({ message: "Backend is running" })
);

app.get("/api/test-db", async (_req, res) => {
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    res.json({ message: "Database connection successful" });
  } catch (error) {
    console.error("Database connection failed:", error);
    res.status(500).json({ message: "Database connection failed" });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, usn, email, password } = req.body;

    if (![name, usn, email, password].every(
      (value) => typeof value === "string" && value.trim()
    )) {
      return res.status(400).json({
        message: "Name, USN, email and password are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsn = usn.trim().toUpperCase();

    const [existingEmail, existingUsn] = await Promise.all([
      prisma.user.findUnique({ where: { email: normalizedEmail } }),
      prisma.user.findUnique({ where: { usn: normalizedUsn } }),
    ]);

    if (existingEmail) {
      return res.status(409).json({
        message: "Email already registered. Please login.",
      });
    }

    if (existingUsn) {
      return res.status(409).json({
        message: "This USN is already registered.",
      });
    }

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        usn: normalizedUsn,
        email: normalizedEmail,
        passwordHash: await bcrypt.hash(password, 10),
        departmentId: await defaultDepartmentId(),
      },
      include: { department: true },
    });

    res.status(201).json({
      message: "Registration successful",
      token: signUser(user),
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(error.code === "P2002" ? 409 : 500).json({
      message: error.code === "P2002"
        ? "Email or USN already registered."
        : "Registration failed",
    });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Enter email and password" });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const [lead, user] = await Promise.all([
      prisma.projectLeadAccount.findUnique({
        where: { email: normalizedEmail },
        include: { department: true },
      }),
      prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: { department: true, hodAppointment: true },
      }),
    ]);

    if (lead && await bcrypt.compare(password, lead.passwordHash)) {
      return res.json({
        message: "Login successful",
        token: signProjectLead(lead),
        user: {
          user_id: lead.accountId,
          name: lead.name,
          email: lead.email,
          usn: null,
          role: "PROJECT_LEAD",
          department: lead.department.name,
        },
      });
    }

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Check whether this user has an active Tech Lead assignment.
    const techLeadAssignment = await prisma.projectMember.findFirst({
      where: {
        userId: user.userId,
        endedAt: null,
        techLead: { isNot: null },
      },
    });

    const role = user.hodAppointment
      ? "HOD"
      : techLeadAssignment
        ? "TECH_LEAD"
        : "STUDENT";

    res.json({
      message: "Login successful",
      token: signUser(user, role),
      user: publicUser(user, role),
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Login failed" });
  }
});

app.post("/api/auth/google", async (req, res) => {
  try {
    const { accessToken } = req.body;

    if (!accessToken) {
      return res.status(400).json({ message: "Google access token is required" });
    }

    if (!GOOGLE_CLIENT_ID) {
      return res.status(500).json({ message: "Google Client ID is not configured" });
    }

    const tokenResponse = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );

    if (!tokenResponse.ok) {
      return res.status(401).json({ message: "Invalid or expired Google token" });
    }

    const tokenInfo = await tokenResponse.json();
    const audience = tokenInfo.aud || tokenInfo.audience || tokenInfo.issued_to;

    if (audience !== GOOGLE_CLIENT_ID || Number(tokenInfo.expires_in) <= 0) {
      return res.status(401).json({ message: "Google token verification failed" });
    }

    const userResponse = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (!userResponse.ok) {
      return res.status(401).json({ message: "Unable to retrieve Google account details" });
    }

    const info = await userResponse.json();

    if (
      !info.email ||
      info.email_verified !== true ||
      !info.sub ||
      (tokenInfo.sub && tokenInfo.sub !== info.sub)
    ) {
      return res.status(401).json({ message: "Google account verification failed" });
    }

    const email = info.email.trim().toLowerCase();

    let user = await prisma.user.findUnique({
      where: { email },
      include: { department: true, hodAppointment: true },
    });

    if (!user) {
      const passwordHash = await bcrypt.hash(
        crypto.randomBytes(32).toString("hex"),
        10
      );

      user = await prisma.user.create({
        data: {
          name: info.name || email.split("@")[0],
          email,
          passwordHash,
          departmentId: await defaultDepartmentId(),
        },
        include: { department: true, hodAppointment: true },
      });
    }

    const techLeadAssignment = await prisma.projectMember.findFirst({
      where: {
        userId: user.userId,
        endedAt: null,
        techLead: { isNot: null },
      },
    });

    const role = user.hodAppointment
      ? "HOD"
      : techLeadAssignment
        ? "TECH_LEAD"
        : "STUDENT";

    res.json({
      message: "Google login successful",
      token: signUser(user, role),
      user: publicUser(user, role),
    });
  } catch (error) {
    console.error("Google login error:", error);
    res.status(500).json({ message: "Google authentication failed" });
  }
});

// PROJECT LEAD PROFILE

app.get("/api/project-lead/profile", requireProjectLead, async (req, res) => {
  try {
    const lead = await projectLeadFromAuth(req.auth);

    if (!lead) {
      return res.status(403).json({ message: "Project Lead access only." });
    }

    res.json({
      user: {
        user_id: lead.accountId,
        name: lead.name,
        email: lead.email,
        phone: null,
        department: lead.department.name,
        designation: "Project Lead",
        employee_id: null,
      },
    });
  } catch (error) {
    console.error("Load project lead profile:", error);
    res.status(500).json({ message: "Unable to load profile." });
  }
});

app.put("/api/project-lead/profile", requireProjectLead, async (req, res) => {
  try {
    const leadId = await resolveProjectLeadAccountId(req.auth);

    if (!leadId) {
      return res.status(403).json({ message: "Project Lead access only." });
    }

    const { name } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Name is required." });
    }

    const lead = await prisma.projectLeadAccount.update({
      where: { accountId: leadId },
      data: { name: name.trim() },
      include: { department: true },
    });

    res.json({
      message: "Profile updated.",
      user: {
        user_id: lead.accountId,
        name: lead.name,
        email: lead.email,
        department: lead.department.name,
        designation: "Project Lead",
      },
    });
  } catch (error) {
    console.error("Update project lead profile:", error);
    res.status(500).json({ message: "Unable to update profile." });
  }
});

// STUDENT PROJECTS

app.get("/api/student/my-projects", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({ message: "User account not found." });
    }

    const memberships = await prisma.projectMember.findMany({
      where: { userId: user.userId, endedAt: null },
      include: {
        project: true,
        techLead: true,
        teamLead: true,
        teamMember: true,
      },
      orderBy: { assignedAt: "desc" },
    });

    res.json({
      projects: memberships.map((item) => ({
        ...publicProject(item.project),
        role: roleForMembership(item),
        membershipId: item.membershipId,
      })),
    });
  } catch (error) {
    console.error("Load assigned projects:", error);
    res.status(500).json({ message: "Unable to load assigned projects." });
  }
});

// PROJECT LEAD PROJECTS

app.get("/api/project-lead/my-projects", requireProjectLead, async (req, res) => {
  try {
    const accountId = await resolveProjectLeadAccountId(req.auth);

    if (!accountId) {
      return res.status(403).json({ message: "Project Lead access only." });
    }

    const projects = await prisma.project.findMany({
      where: { projectLeadAccountId: accountId },
      orderBy: { createdAt: "desc" },
      include: {
        phases: { orderBy: { phaseOrder: "asc" } },
        memberships: {
          where: { endedAt: null },
          include: {
            user: true,
            techLead: true,
            teamLead: true,
            teamMember: true,
          },
        },
      },
    });

    res.json({
      projects: projects.map((project) => ({
        ...publicProject(project),
        phases: project.phases,
        members: project.memberships.map((member) => ({
          ...publicUser(member.user),
          role: roleForMembership(member),
          membershipId: member.membershipId,
        })),
      })),
    });
  } catch (error) {
    console.error("Load project lead projects:", error);
    res.status(500).json({ message: "Unable to load projects." });
  }
});

app.post("/api/project-lead/projects", requireProjectLead, async (req, res) => {
  try {
    const lead = await projectLeadFromAuth(req.auth);

    if (!lead) {
      return res.status(403).json({ message: "Project Lead access only." });
    }

    const { name, projectId, deadline, description } = req.body;

    if (!name?.trim() || !projectId?.trim()) {
      return res.status(400).json({ message: "Project name and ID are required." });
    }

    const parsedDeadline = deadline
      ? new Date(`${deadline}T00:00:00.000Z`)
      : null;

    if (deadline && Number.isNaN(parsedDeadline.getTime())) {
      return res.status(400).json({ message: "Enter a valid deadline." });
    }

    const project = await prisma.project.create({
      data: {
        projectId: projectId.trim(),
        projectName: name.trim(),
        description: description?.trim() || null,
        deadline: parsedDeadline,
        departmentId: lead.departmentId,
        projectLeadAccountId: lead.accountId,
      },
    });

    res.status(201).json({
      message: "Project created successfully.",
      project: publicProject(project),
    });
  } catch (error) {
    console.error("Create project:", error);
    res.status(error.code === "P2002" ? 409 : 500).json({
      message: error.code === "P2002"
        ? "That project ID is already in use."
        : "Unable to create project.",
    });
  }
});

app.get("/api/project-lead/projects/:projectId", requireProjectLead, async (req, res) => {
  try {
    const accountId = await resolveProjectLeadAccountId(req.auth);

    if (!accountId) {
      return res.status(403).json({ message: "Project Lead access only." });
    }

    const project = await prisma.project.findFirst({
      where: {
        projectId: req.params.projectId,
        projectLeadAccountId: accountId,
      },
      include: {
        memberships: {
          include: {
            user: true,
            techLead: true,
            teamLead: true,
            teamMember: true,
          },
          orderBy: { assignedAt: "asc" },
        },
        phases: {
          include: { tasks: true },
          orderBy: { phaseOrder: "asc" },
        },
      },
    });

    if (!project) {
      return res.status(404).json({ message: "Project not found." });
    }

    const members = project.memberships
      .filter((member) => !member.endedAt)
      .map((member) => ({
        ...publicUser(member.user),
        role: roleForMembership(member),
        membershipId: member.membershipId,
        assignedAt: member.assignedAt,
      }));

    const previousMembers = project.memberships
      .filter((member) => member.endedAt)
      .map((member) => ({
        ...publicUser(member.user),
        role: roleForMembership(member),
        added_at: member.assignedAt,
        removed_at: member.endedAt,
      }));

    res.json({
      project: {
        ...publicProject(project),
        phases: project.phases,
        members,
        previousMembers,
      },
    });
  } catch (error) {
    console.error("Load project details:", error);
    res.status(500).json({ message: "Unable to load project details." });
  }
});

app.post("/api/project-lead/projects/:projectId/members", requireProjectLead, async (req, res) => {
  try {
    const lead = await projectLeadFromAuth(req.auth);
    const { usn, email, role } = req.body;

    if (!lead) {
      return res.status(403).json({ message: "Project Lead access only." });
    }

    if (
      !usn?.trim() ||
      !email?.trim() ||
      !["TEAM_LEAD", "TECH_LEAD", "TEAM_MEMBER"].includes(role)
    ) {
      return res.status(400).json({ message: "Enter a USN, email, and valid role." });
    }

    const project = await prisma.project.findFirst({
      where: {
        projectId: req.params.projectId,
        projectLeadAccountId: lead.accountId,
      },
    });

    if (!project) {
      return res.status(404).json({ message: "Project not found." });
    }

    const user = await prisma.user.findFirst({
      where: {
        usn: usn.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
      },
      include: { department: true },
    });

    if (!user) {
      return res.status(404).json({
        message: "No registered user matches both that USN and email.",
      });
    }

    const active = await prisma.projectMember.findFirst({
      where: {
        userId: user.userId,
        projectId: project.projectId,
        endedAt: null,
      },
    });

    if (active) {
      return res.status(409).json({
        message: "This user is already assigned to the project.",
      });
    }

    const member = await prisma.$transaction(async (tx) => {
      const membership = await tx.projectMember.create({
        data: {
          userId: user.userId,
          projectId: project.projectId,
          assignedByPLId: lead.accountId,
        },
      });

      await attachRole(tx, membership, role);
      return membership;
    });

    res.status(201).json({
      message: "User added to project.",
      member: {
        ...publicUser(user),
        role,
        membershipId: member.membershipId,
      },
    });
  } catch (error) {
    console.error("Add project member:", error);
    res.status(error.code === "P2002" ? 409 : 500).json({
      message: error.code === "P2002"
        ? "This role assignment already exists."
        : "Unable to add user to the project.",
    });
  }
});

app.delete("/api/project-lead/projects/:projectId/members/:userId", requireProjectLead, async (req, res) => {
  try {
    const accountId = await resolveProjectLeadAccountId(req.auth);
    const userId = Number(req.params.userId);

    if (!accountId) {
      return res.status(403).json({ message: "Project Lead access only." });
    }

    if (!Number.isInteger(userId) || userId < 1) {
      return res.status(400).json({ message: "Invalid project member." });
    }

    const project = await prisma.project.findFirst({
      where: {
        projectId: req.params.projectId,
        projectLeadAccountId: accountId,
      },
    });

    if (!project) {
      return res.status(404).json({ message: "Project not found." });
    }

    const membership = await prisma.projectMember.findFirst({
      where: {
        projectId: project.projectId,
        userId,
        endedAt: null,
      },
    });

    if (!membership) {
      return res.status(404).json({
        message: "Active project membership not found.",
      });
    }

    await prisma.projectMember.update({
      where: { membershipId: membership.membershipId },
      data: { endedAt: new Date() },
    });

    res.json({ message: "Project member removed." });
  } catch (error) {
    console.error("Remove project member:", error);
    res.status(500).json({ message: "Unable to remove project member." });
  }
});

// HOD PROJECTS

app.get("/api/hod/projects", requireHod, async (req, res) => {
  try {
    const projects = await prisma.project.findMany({
      where: { departmentId: req.hod.departmentId },
      include: {
        projectLeadAccount: true,
        phases: { orderBy: { phaseOrder: "asc" } },
        memberships: {
          where: { endedAt: null },
          include: {
            user: true,
            techLead: true,
            teamLead: true,
            teamMember: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({
      projects: projects.map((project) => ({
        ...publicProject(project),
        projectLead: {
          accountId: project.projectLeadAccount.accountId,
          name: project.projectLeadAccount.name,
          email: project.projectLeadAccount.email,
        },
        phases: project.phases,
        members: project.memberships.map((member) => ({
          ...publicUser(member.user),
          role: roleForMembership(member),
        })),
      })),
    });
  } catch (error) {
    console.error("Fetch HOD projects:", error);
    res.status(500).json({ message: "Failed to fetch projects." });
  }
});

app.get("/api/hod/project-leads", requireHod, async (req, res) => {
  try {
    const leads = await prisma.projectLeadAccount.findMany({
      where: { departmentId: req.hod.departmentId },
      orderBy: { createdAt: "asc" },
      select: {
        accountId: true,
        name: true,
        email: true,
        departmentId: true,
        createdAt: true,
      },
    });

    const compatibleLeads = leads.map((lead) => ({
      ...lead,
      user_id: lead.accountId,
      dept_name: req.hodUser.department.name,
    }));

    res.json({
      projectLeads: compatibleLeads,
      leads: compatibleLeads,
    });
  } catch (error) {
    console.error("Fetch HOD project leads:", error);
    res.status(500).json({ message: "Failed to fetch Project Leads." });
  }
});

app.get("/api/hod/registered-students", requireHod, async (req, res) => {
  try {
    const hodUserIds = (
      await prisma.hOD.findMany({ select: { userId: true } })
    ).map((row) => row.userId);

    const users = await prisma.user.findMany({
      where: {
        departmentId: req.hod.departmentId,
        userId: { notIn: hodUserIds },
      },
      orderBy: { name: "asc" },
      select: {
        userId: true,
        name: true,
        email: true,
        usn: true,
      },
    });

    res.json({
      students: users.map((user) => ({
        user_id: user.userId,
        name: user.name,
        email: user.email,
        usn: user.usn,
        dept_name: req.hodUser.department.name,
      })),
    });
  } catch (error) {
    console.error("Fetch registered users:", error);
    res.status(500).json({ message: "Failed to fetch registered users." });
  }
});

app.get("/api/hod/department-assignment", requireHod, async (req, res) => {
  try {
    const lead = await prisma.projectLeadAccount.findUnique({
      where: { departmentId: req.hod.departmentId },
      select: {
        accountId: true,
        name: true,
        email: true,
        departmentId: true,
      },
    });

    res.json({
      assignment: lead
        ? {
            assignedUser: {
              user_id: lead.accountId,
              name: lead.name,
              email: lead.email,
              department: req.hodUser.department.name,
              role: "PROJECT_LEAD",
            },
          }
        : null,
    });
  } catch (error) {
    console.error("Fetch department Project Lead:", error);
    res.status(500).json({ message: "Failed to fetch department assignment" });
  }
});

app.put("/api/hod/department-assignment", requireHod, async (req, res) => {
  try {
    const userId = Number(req.body.studentId);

    if (!Number.isInteger(userId) || userId < 1) {
      return res.status(400).json({
        message: "Select a valid Project Lead account.",
      });
    }

    const user = await prisma.user.findUnique({
      where: { userId },
      include: { department: true },
    });

    if (
      !user ||
      user.departmentId !== req.hod.departmentId ||
      user.email.toLowerCase() !== String(req.body.email || "").trim().toLowerCase()
    ) {
      return res.status(404).json({
        message: "Registered user account not found in this department.",
      });
    }

    if (!(await bcrypt.compare(String(req.body.password || ""), user.passwordHash))) {
      return res.status(401).json({ message: "Incorrect account password." });
    }

    const lead = await prisma.projectLeadAccount.upsert({
      where: { departmentId: req.hod.departmentId },
      update: {
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
      },
      create: {
        departmentId: req.hod.departmentId,
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
      },
    });

    res.json({
      message: "Department Project Lead assigned successfully",
      assignment: {
        user_id: lead.accountId,
        name: lead.name,
        email: lead.email,
        department: user.department.name,
      },
    });
  } catch (error) {
    console.error("Assign department Project Lead:", error);
    res.status(error.code === "P2002" ? 409 : 500).json({
      message: error.code === "P2002"
        ? "That email is already used by a Project Lead account."
        : "Failed to assign Project Lead.",
    });
  }
});

app.delete("/api/hod/department-assignment", requireHod, async (req, res) => {
  try {
    const lead = await prisma.projectLeadAccount.findUnique({
      where: { departmentId: req.hod.departmentId },
    });

    if (!lead) {
      return res.status(404).json({
        message: "No Project Lead is currently assigned",
      });
    }

    const assignedProjects = await prisma.project.count({
      where: { projectLeadAccountId: lead.accountId },
    });

    if (assignedProjects) {
      return res.status(409).json({
        message: "Reassign this department's projects before removing its Project Lead account.",
      });
    }

    await prisma.projectLeadAccount.delete({
      where: { accountId: lead.accountId },
    });

    res.json({
      message: "Department Project Lead assignment removed successfully",
    });
  } catch (error) {
    console.error("Remove department Project Lead:", error);
    res.status(500).json({
      message: "Failed to remove department assignment",
    });
  }
});

app.post("/api/hod/create-project-lead", requireHod, async (req, res) => {
  try {
    const { name, email, temporaryPassword } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim()
    ) {
      return res.status(400).json({ message: "Name and email are required" });
    }

    if (typeof temporaryPassword !== "string" || temporaryPassword.length < 8) {
      return res.status(400).json({
        message: "Temporary password must be at least 8 characters",
      });
    }

    const lead = await prisma.projectLeadAccount.create({
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        passwordHash: await bcrypt.hash(temporaryPassword, 10),
        departmentId: req.hod.departmentId,
      },
    });

    res.status(201).json({
      message: "Permanent Project Lead account created successfully",
      temporaryPassword,
      projectLead: {
        accountId: lead.accountId,
        user_id: lead.accountId,
        name: lead.name,
        email: lead.email,
        dept_name: req.hodUser.department.name,
        role: "PROJECT_LEAD",
      },
    });
  } catch (error) {
    console.error("Create Project Lead:", error);
    res.status(error.code === "P2002" ? 409 : 500).json({
      message: error.code === "P2002"
        ? "A Project Lead account already exists for this department or email."
        : "Failed to create permanent Project Lead account",
    });
  }
});

app.put("/api/hod/project-lead/reset-password", requireHod, async (req, res) => {
  try {
    const accountId = Number(req.body.userId);
    const password = req.body.temporaryPassword;

    if (!Number.isInteger(accountId) || accountId < 1) {
      return res.status(400).json({
        message: "Select a valid Project Lead account.",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        message: "Temporary password must be at least 8 characters.",
      });
    }

    const lead = await prisma.projectLeadAccount.findFirst({
      where: {
        accountId,
        departmentId: req.hod.departmentId,
      },
    });

    if (!lead) {
      return res.status(404).json({
        message: "Permanent Project Lead account not found.",
      });
    }

    await prisma.projectLeadAccount.update({
      where: { accountId },
      data: { passwordHash: await bcrypt.hash(password, 10) },
    });

    res.json({ message: "Project Lead password reset successfully." });
  } catch (error) {
    console.error("Reset Project Lead password:", error);
    res.status(500).json({
      message: "Failed to reset Project Lead password.",
    });
  }
});

// HOD MEETINGS

app.get("/api/hod/meetings", requireHod, async (req, res) => {
  try {
    const meetings = await prisma.meeting.findMany({
      where: { departmentId: req.hod.departmentId },
      include: {
        project: true,
        requestedByUser: true,
        requestedByPL: true,
      },
      orderBy: { startAt: "asc" },
    });

    res.json({ meetings: meetings.map(meetingView) });
  } catch (error) {
    console.error("Fetch HOD meetings:", error);
    res.status(500).json({ message: "Failed to fetch meetings." });
  }
});

app.post("/api/hod/meetings", requireHod, async (req, res) => {
  try {
    const { title, project_id, date, startTime, endTime, venue } = req.body;

    if (![title, date, startTime, endTime, venue].every(
      (value) => typeof value === "string" && value.trim()
    )) {
      return res.status(400).json({ message: "Complete all meeting fields." });
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) ||
      endTime <= startTime
    ) {
      return res.status(400).json({ message: "Enter a valid date and time range." });
    }

    const startAt = new Date(`${date}T${startTime}:00+05:30`);
    const endAt = new Date(`${date}T${endTime}:00+05:30`);

    if (startAt <= new Date()) {
      return res.status(400).json({
        message: "You cannot schedule a meeting in the past.",
      });
    }

    const overlap = await prisma.meeting.findFirst({
      where: {
        departmentId: req.hod.departmentId,
        startAt: { lt: endAt },
        endAt: { gt: startAt },
        status: { not: "CANCELLED" },
      },
    });

    if (overlap) {
      return res.status(409).json({
        message: "A meeting is already scheduled during this time.",
      });
    }

    let projectId = null;

    if (project_id) {
      const linked = await prisma.project.findFirst({
        where: {
          projectId: project_id,
          departmentId: req.hod.departmentId,
        },
      });

      if (!linked) {
        return res.status(400).json({
          message: "Selected project was not found in this department.",
        });
      }

      projectId = linked.projectId;
    }

    const meeting = await prisma.meeting.create({
      data: {
        title: title.trim(),
        startAt,
        endAt,
        venue: venue.trim(),
        departmentId: req.hod.departmentId,
        projectId,
      },
    });

    res.status(201).json({
      message: "Meeting scheduled.",
      meeting: meetingView({
        ...meeting,
        project: projectId
          ? await prisma.project.findUnique({ where: { projectId } })
          : null,
      }),
    });
  } catch (error) {
    console.error("Create HOD meeting:", error);
    res.status(500).json({ message: "Failed to schedule meeting." });
  }
});

app.patch("/api/hod/meetings/:meetingId/status", requireHod, async (req, res) => {
  try {
    const status = ({
      Approved: "APPROVED",
      Rejected: "REJECTED",
      Pending: "PENDING",
    })[req.body.status] || req.body.status;

    if (!["APPROVED", "REJECTED", "PENDING", "CANCELLED"].includes(status)) {
      return res.status(400).json({ message: "Invalid meeting status." });
    }

    const meetingId = Number(req.params.meetingId);

    const meeting = await prisma.meeting.updateMany({
      where: {
        meetingId,
        departmentId: req.hod.departmentId,
      },
      data: {
        status,
        reviewedById: req.hod.userId,
        reviewedAt: new Date(),
      },
    });

    if (!meeting.count) {
      return res.status(404).json({ message: "Meeting not found." });
    }

    const updated = await prisma.meeting.findUnique({
      where: { meetingId },
      include: { project: true },
    });

    res.json({
      message: "Meeting status updated.",
      meeting: meetingView(updated),
    });
  } catch (error) {
    console.error("Update HOD meeting status:", error);
    res.status(500).json({ message: "Failed to update meeting status." });
  }
});

app.patch("/api/hod/projects/:projectId/lead", requireHod, async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const leadId = Number(req.body.leadId);

    const project = await prisma.project.findFirst({
      where: {
        projectId,
        departmentId: req.hod.departmentId,
      },
    });

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (!Number.isInteger(leadId) || leadId < 1) {
      return res.status(400).json({
        message: "A Project Lead account is required.",
      });
    }

    const lead = await prisma.projectLeadAccount.findFirst({
      where: {
        accountId: leadId,
        departmentId: req.hod.departmentId,
      },
    });

    if (!lead) {
      return res.status(404).json({
        message: "Project Lead not found in this department",
      });
    }

    const updated = await prisma.project.update({
      where: { projectId },
      data: { projectLeadAccountId: leadId },
      include: { projectLeadAccount: true },
    });

    res.json({
      message: "Project Lead assignment updated successfully",
      project: {
        ...publicProject(updated),
        projectLead: updated.projectLeadAccount,
      },
    });
  } catch (error) {
    console.error("Project Lead assignment:", error);
    res.status(500).json({
      message: "Failed to update Project Lead assignment",
    });
  }
});

// HOD PROFILE

function hodProfileView(user) {
  return {
    id: user.hodAppointment.hodId,
    name: user.name,
    designation: "Head of Department",
    employeeId: user.usn || `HOD-${user.userId}`,
    joiningDate: user.hodAppointment.appointedAt,
    email: user.email,
    phone: user.phone || "",
    department: user.department.name,
    institution: "",
    location: "",
    profileImage: user.profileImage,
  };
}

app.get("/api/hod/profile", requireHod, async (req, res) => {
  res.json({ profile: hodProfileView(req.hodUser) });
});

app.put("/api/hod/profile", requireHod, async (req, res) => {
  try {
    const { name, email, phone } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim()
    ) {
      return res.status(400).json({
        message: "Name and email are required",
      });
    }

    const user = await prisma.user.update({
      where: { userId: req.hodUser.userId },
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: typeof phone === "string" ? phone.trim() || null : null,
      },
      include: {
        department: true,
        hodAppointment: true,
      },
    });

    res.json({
      message: "HOD profile updated successfully",
      profile: hodProfileView(user),
    });
  } catch (error) {
    console.error("Update HOD profile:", error);
    res.status(error.code === "P2002" ? 409 : 500).json({
      message: error.code === "P2002"
        ? "Email is already in use."
        : "Failed to update HOD profile",
    });
  }
});

app.patch("/api/hod/profile/image", requireHod, async (req, res) => {
  try {
    const { profileImage } = req.body;

    if (
      profileImage !== null &&
      (typeof profileImage !== "string" || !profileImage.startsWith("data:image/"))
    ) {
      return res.status(400).json({ message: "Invalid profile image" });
    }

    const user = await prisma.user.update({
      where: { userId: req.hodUser.userId },
      data: { profileImage },
    });

    res.json({
      message: "Profile image updated successfully",
      profileImage: user.profileImage,
    });
  } catch (error) {
    console.error("Update HOD profile image:", error);
    res.status(500).json({ message: "Failed to update profile image" });
  }
});

// TECH LEAD DASHBOARD

app.get("/api/tech-lead/dashboard", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({ message: "User account not found." });
    }

    const assignments = await prisma.projectMember.findMany({
      where: {
        userId: user.userId,
        endedAt: null,
        techLead: { isNot: null },
      },
      include: {
        project: {
          include: {
            phases: {
              orderBy: { phaseOrder: "asc" },
            },
            memberships: {
              where: { endedAt: null },
              include: {
                user: true,
                techLead: true,
                teamLead: true,
                teamMember: true,
              },
            },
          },
        },
      },
    });

    const projects = assignments.map(({ project }) => ({
      ...publicProject(project),
      phases: project.phases,
      members: project.memberships.map((member) => ({
        ...publicUser(member.user),
        role: roleForMembership(member),
        membershipId: member.membershipId,
      })),
    }));

    res.json({ projects });
  } catch (error) {
    console.error("Load Tech Lead dashboard:", error);
    res.status(500).json({
      message: "Unable to load Tech Lead dashboard.",
    });
  }
});
// TEAM MEMEBER 

// TEAM MEMBER PROJECT DETAILS
app.get("/api/team-member/my-projects", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    const memberships = await prisma.projectMember.findMany({
      where: {
        userId: user.userId,
        endedAt: null,
        teamMember: {
          isNot: null,
        },
      },
      include: {
        project: true,
      },
      orderBy: {
        assignedAt: "desc",
      },
    });
        const projects = memberships.map(({ project }) => ({
      projectId: project.projectId,
      projectName: project.projectName,
      description: project.description,
      startDate: project.startDate,
      deadline: project.deadline,
      status: project.status,
    }));

    res.json({
      success: true,
      projects,
    });

  } catch (error) {
    console.error("Team Member projects error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load projects.",
    });
  }
});

    // ==========================================
// TEAM MEMBER - GET MY TASKS
// ==========================================

app.get("/api/team-member/my-tasks", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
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
                project: true,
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

    const now = new Date();

    const totalTasks = tasks.length;

    const completedTasks = tasks.filter(
      (task) => task.status === "COMPLETED"
    ).length;

    const incompleteTasks = tasks.filter(
      (task) => task.status !== "COMPLETED"
    ).length;

    const overdueTasks = tasks.filter(
      (task) =>
        task.status !== "COMPLETED" &&
        new Date(task.deadline) < now
    ).length;

    return res.json({
      success: true,

      stats: {
        totalTasks,
        incompleteTasks,
        completedTasks,
        overdueTasks,
      },

      tasks: tasks.map((task) => ({
        individualTaskId: task.individualTaskId,
        title: task.title,
        description: task.description,
        deadline: task.deadline,
        priority: task.priority,
        status: task.status,

        project: {
          projectId: task.task.phase.project.projectId,
          projectName: task.task.phase.project.projectName,
        },

        phase: {
          phaseId: task.task.phase.phaseId,
          phaseName: task.task.phase.phaseName,
        },

        checklistItems: task.checklistItems,

        submissions: task.submissions,
      })),
    });

  } catch (error) {
    console.error("Team Member tasks error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load assigned tasks.",
    });
  }
});


// ==========================================
// TEAM MEMBER - GET CHECKLIST
// ==========================================

app.get(
  "/api/team-member/tasks/:taskId/checklist",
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

      const checklist = await prisma.taskChecklistItem.findMany({
        where: {
          individualTaskId: taskId,
        },
        orderBy: {
          itemOrder: "asc",
        },
      });

      res.json({
        success: true,
        checklist,
      });

    } catch (error) {
      console.error("Checklist fetch error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to fetch checklist.",
      });
    }
  }
);
// ==========================================
// TEAM MEMBER - ADD CHECKLIST ITEM
// ==========================================

app.post(
  "/api/team-member/tasks/:taskId/checklist",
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
      const { title } = req.body;

      if (!Number.isInteger(taskId) || taskId < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid task ID.",
        });
      }

      if (!title || !title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Checklist title is required.",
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

      const count = await prisma.taskChecklistItem.count({
        where: {
          individualTaskId: taskId,
        },
      });

      const item = await prisma.taskChecklistItem.create({
        data: {
          title: title.trim(),
          itemOrder: count + 1,
          individualTaskId: taskId,
          createdById: user.userId,
          source: "MANUAL",
        },
      });

      res.status(201).json({
        success: true,
        message: "Checklist item added successfully.",
        item,
      });

    } catch (error) {
      console.error("Checklist creation error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to add checklist item.",
      });
    }
  }
);
// ==========================================
// TEAM MEMBER - UPDATE CHECKLIST ITEM
// ==========================================

app.patch(
  "/api/team-member/checklist/:itemId",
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

      const itemId = Number(req.params.itemId);
      const { title, isCompleted } = req.body;

      if (!Number.isInteger(itemId) || itemId < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid checklist item ID.",
        });
      }

      const existingItem = await prisma.taskChecklistItem.findFirst({
        where: {
          itemId,
          individualTask: {
            assignedToId: user.userId,
          },
        },
      });

      if (!existingItem) {
        return res.status(404).json({
          success: false,
          message: "Checklist item not found.",
        });
      }

      const data = {};

      if (typeof title === "string" && title.trim()) {
        data.title = title.trim();
      }

      if (typeof isCompleted === "boolean") {
        data.isCompleted = isCompleted;
        data.completedAt = isCompleted ? new Date() : null;
      }

      if (Object.keys(data).length === 0) {
        return res.status(400).json({
          success: false,
          message: "No valid changes provided.",
        });
      }

      data.updatedById = user.userId;

      const updatedItem = await prisma.taskChecklistItem.update({
        where: {
          itemId,
        },
        data,
      });

      res.json({
        success: true,
        message: "Checklist updated successfully.",
        item: updatedItem,
      });

    } catch (error) {
      console.error("Checklist update error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to update checklist.",
      });
    }
  }
);
// ==========================================
// TEAM MEMBER - DELETE CHECKLIST ITEM
// ==========================================

app.delete(
  "/api/team-member/checklist/:itemId",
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

      const itemId = Number(req.params.itemId);

      if (!Number.isInteger(itemId) || itemId < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid checklist item ID.",
        });
      }

      const item = await prisma.taskChecklistItem.findFirst({
        where: {
          itemId,
          individualTask: {
            assignedToId: user.userId,
          },
        },
      });

      if (!item) {
        return res.status(404).json({
          success: false,
          message: "Checklist item not found.",
        });
      }

      await prisma.taskChecklistItem.delete({
        where: {
          itemId,
        },
      });

      res.json({
        success: true,
        message: "Checklist item deleted successfully.",
      });

    } catch (error) {
      console.error("Checklist deletion error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to delete checklist item.",
      });
    }
  }
);
// ==========================================
// Team member submission history, grouped by assigned task.
app.get("/api/team-member/submission-history", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);
    if (!user) return res.status(401).json({ success: false, message: "User not found." });
    const tasks = await prisma.individualTask.findMany({
      where: { assignedToId: user.userId, submissions: { some: { submittedById: user.userId } } },
      include: {
        task: { include: { phase: { include: { project: true } } } },
        submissions: {
          where: { submittedById: user.userId },
          orderBy: { submittedAt: "desc" },
          include: {
            files: true,
            reviews: {
              orderBy: { reviewedAt: "desc" },
              include: {
                reviewerUser: { select: { name: true } },
                reviewerPL: { select: { name: true } },
              },
            },
          },
        },
      },
    });
    res.json({ success: true, tasks: tasks.map(task => ({
      individualTaskId: task.individualTaskId,
      title: task.title,
      projectName: task.task.phase.project.projectName,
      submissions: task.submissions,
    })) });
  } catch (error) {
    console.error("Submission history error:", error);
    res.status(500).json({ success: false, message: "Unable to load submission history." });
  }
});

app.post("/api/team-member/tasks/:taskId/submissions", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);
    if (!user) return res.status(401).json({ success: false, message: "User not found." });
    const taskId = Number(req.params.taskId);
    if (!Number.isInteger(taskId) || taskId < 1)
      return res.status(400).json({ success: false, message: "Invalid task ID." });
    const task = await prisma.individualTask.findFirst({
      where: { individualTaskId: taskId, assignedToId: user.userId },
    });
    if (!task) return res.status(404).json({ success: false, message: "Task not found." });
    const { fileName, fileType, fileData, description } = req.body || {};
    const match = typeof fileData === "string" && fileData.match(/^data:[^,]*;base64,([A-Za-z0-9+/]+={0,2})$/);
    if (typeof fileName !== "string" || !fileName.trim() || !match)
      return res.status(400).json({ success: false, message: "Choose a valid file." });
    const fileSize = Buffer.from(match[1], "base64").length;
    if (fileSize > 3 * 1024 * 1024)
      return res.status(400).json({ success: false, message: "File must be 3 MB or smaller." });
    const submission = await prisma.submission.create({
      data: {
        individualTaskId: taskId, submittedById: user.userId,
        description: typeof description === "string" ? description.slice(0, 2000) : null,
        files: { create: {
          fileName: fileName.slice(0, 255), fileType: typeof fileType === "string" ? fileType : "application/octet-stream",
          fileSize, fileUrl: fileData,
        } },
      },
    });
    res.status(201).json({ success: true, submission });
  } catch (error) {
    console.error("Submission save error:", error);
    res.status(500).json({ success: false, message: "Unable to save submission." });
  }
});

// Record a review against one specific submission version.
app.post("/api/submissions/:submissionId/reviews", requireAuth, async (req, res) => {
  try {
    const submissionId = Number(req.params.submissionId);
    const { decision, feedback } = req.body || {};
    if (!Number.isInteger(submissionId) || submissionId < 1 ||
        !["APPROVED", "CHANGES_REQUESTED"].includes(decision) ||
        typeof feedback !== "string" || !feedback.trim())
      return res.status(400).json({ success: false, message: "A decision and remark are required." });
    const submission = await prisma.submission.findUnique({
      where: { submissionId },
      include: { individualTask: { include: { task: { include: { phase: { include: { project: true } } } } } } },
    });
    if (!submission) return res.status(404).json({ success: false, message: "Submission not found." });
    const project = submission.individualTask.task.phase.project;
    let reviewerRole, reviewerUserId, reviewerPLId;
    if (req.auth.role === "PROJECT_LEAD") {
      const lead = await projectLeadFromAuth(req.auth);
      if (lead?.accountId === project.projectLeadAccountId) { reviewerRole = "PL"; reviewerPLId = lead.accountId; }
    } else {
      const user = await userFromAuth(req.auth);
      if (user && user.userId !== submission.submittedById) {
        const member = await prisma.projectMember.findFirst({
          where: { userId: user.userId, projectId: project.projectId, endedAt: null },
          include: { techLead: true, teamLead: true },
        });
        if (member && ["TECH_LEAD", "TEAM_LEAD"].includes(roleForMembership(member))) {
          reviewerRole = roleForMembership(member);
          reviewerUserId = user.userId;
        }
      }
    }
    if (!reviewerRole) return res.status(403).json({ success: false, message: "Reviewer access required." });
    const [review] = await prisma.$transaction([
      prisma.submissionReview.create({ data: {
        submissionId, reviewerRole, reviewerUserId, reviewerPLId,
        decision, feedback: feedback.trim().slice(0, 2000), reviewedAt: new Date(),
      } }),
      prisma.submission.update({ where: { submissionId }, data: { status: decision } }),
    ]);
    res.status(201).json({ success: true, review });
  } catch (error) {
    console.error("Submission review error:", error);
    res.status(500).json({ success: false, message: "Unable to save review." });
  }
});

// TEAM MEMBER - SUBMISSION HISTORY
// ==========================================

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

      // Verify that this task belongs to the logged-in member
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

      // Fetch submission history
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
                select: {
                  userId: true,
                  name: true,
                },
              },
              reviewerPL: {
                select: {
                  accountId: true,
                  name: true,
                },
              },
            },
            orderBy: {
              reviewedAt: "desc",
            },
          },
        },

        orderBy: {
          submittedAt: "desc",
        },
      });

      res.json({
        success: true,
        taskId,
        totalSubmissions: submissions.length,
        submissions,
      });

    } catch (error) {
      console.error("Submission history error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to fetch submission history.",
      });
    }
  }
);
// ==========================================
// TEAM MEMBER - GET PROFILE
// ==========================================

app.get("/api/team-member/profile", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    res.json({
      success: true,
      profile: {
        userId: user.userId,
        name: user.name,
        email: user.email,
        usn: user.usn,
        department: user.department,
      },
    });

  } catch (error) {
    console.error("Team Member profile error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load profile.",
    });
  }
});
// TEAM LEAD PROJECTS

app.get("/api/team-lead/my-projects", requireAuth, async (req, res) => {
  try {
    const userId = Number(req.auth.user_id);

    if (!Number.isInteger(userId) || userId < 1) {
      return res.status(403).json({
        message: "A valid user account is required."
      });
    }

    const projects = await prisma.project.findMany({
      where: {
        members: {
          some: {
            user_id: userId,
            role: "TEAM_LEAD"
          }
        }
      },
      orderBy: {
        created_at: "desc"
      },
      select: {
        project_id: true,
        project_name: true,
        description: true,
        status: true,
        start_date: true,
        deadline: true,
        phases: {
          orderBy: {
            phase_order: "asc"
          },
          select: {
            phase_id: true,
            phase_name: true,
            phase_order: true,
            is_completed: true
          }
        },
        members: {
          select: {
            role: true,
            user: {
              select: {
                user_id: true,
                name: true,
                usn: true
              }
            }
          }
        }
      }
    });

    const result = projects.map(project => {
      const totalPhases = project.phases.length;
      const completedPhases = project.phases.filter(
        phase => phase.is_completed
      ).length;

      return {
        ...project,
        totalPhases,
        completedPhases,
        progressPercent: totalPhases
          ? Math.round((completedPhases / totalPhases) * 100)
          : 0
      };
    });

    res.json({
      isTeamLead: projects.length > 0,
      projects: result
    });
  } catch (error) {
    console.error("Team Lead projects error:", error);
    res.status(500).json({
      message: "Unable to load Team Lead projects."
    });
  }
});

/* -------------------------------------------------------
   START SERVER
------------------------------------------------------- */



app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Backend running at http://localhost:${PORT}`
  );
});

/* -------------------------------------------------------
   CLOSE DATABASE CONNECTIONS
------------------------------------------------------- */
async function shutdown() {
  server.close();
  await prisma.$disconnect();
  await pool.end();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
