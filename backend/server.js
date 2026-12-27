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

// TECH LEAD TASK STUDIO

async function taskStudioProjects(userId) {
  const memberships = await prisma.projectMember.findMany({
    where: { userId, endedAt: null, techLead: { isNot: null } },
    include: {
      project: {
        include: {
          phases: { orderBy: { phaseOrder: "asc" } },
          memberships: {
            where: { endedAt: null, teamLead: { isNot: null } },
            include: { user: { select: { userId: true, name: true } } },
          },
        },
      },
    },
  });
  return [...new Map(memberships.map(({ project }) => [project.projectId, project])).values()];
}

const studioTaskInclude = {
  assignedTo: { select: { userId: true, name: true } },
  task: { include: { phase: { include: { project: { select: { projectId: true, projectName: true } } } } } },
};

function studioTaskView(item) {
  return {
    id: item.individualTaskId,
    title: item.title,
    description: item.description || "",
    priority: item.priority,
    status: item.status,
    startDate: item.task.startDate,
    deadline: item.deadline,
    projectId: item.task.phase.project.projectId,
    projectName: item.task.phase.project.projectName,
    phaseId: item.task.phaseId,
    teamLeadId: item.assignedToId,
    teamLeadName: item.assignedTo.name,
  };
}

function studioDates(startDate, deadline) {
  function parse(value, end) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T${end ? "23:59:59.999" : "00:00:00.000"}Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
  }
  return { start: startDate ? parse(startDate, false) : null, end: parse(deadline, true) };
}

async function studioInput(body, projects) {
  const { projectId, phaseId, teamLeadId, title, description, priority, startDate, deadline } = body;
  const project = projects.find((item) => item.projectId === projectId);
  const phase = project?.phases.find((item) => item.phaseId === Number(phaseId));
  const lead = project?.memberships.find((item) => item.userId === Number(teamLeadId));
  const dates = studioDates(startDate, deadline);
  if (!project || !phase || !lead) return { error: "Choose a project, phase and Team Lead from your assignments." };
  if (typeof title !== "string" || !title.trim() || title.trim().length > 200 ||
      typeof description !== "string" || description.length > 5000 ||
      !["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority)) {
    return { error: "Enter a task title, description and valid priority." };
  }
  if (!dates.end || (startDate && !dates.start) || (dates.start && dates.start > dates.end)) {
    return { error: "Enter a valid deadline on or after the start date." };
  }
  return { phase, lead, title: title.trim(), description: description.trim(), priority, start: dates.start, end: dates.end };
}

app.get("/api/tech-lead/task-studio", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "Please sign in to view Task Studio." });
    const projects = await taskStudioProjects(user.userId);
    const tasks = await prisma.individualTask.findMany({
      where: { assignedById: user.userId, task: { phase: { projectId: { in: projects.map((p) => p.projectId) } } } },
      include: studioTaskInclude,
      orderBy: { individualTaskId: "desc" },
    });
    res.json({
      projects: projects.map((p) => ({
        id: p.projectId, name: p.projectName,
        phases: p.phases.map((phase) => ({ id: phase.phaseId, name: phase.phaseName })),
        teamLeads: [...new Map(p.memberships.map((m) => [m.userId, m.user])).values()],
      })),
      tasks: tasks.map(studioTaskView),
    });
  } catch (error) {
    console.error("Load task studio:", error);
    res.status(500).json({ message: "Unable to load Task Studio." });
  }
});

app.post("/api/tech-lead/task-studio", requireAuth, async (req, res) => {
  try {
    const user = await techLeadProfileUser(req.auth);
    if (!user) return res.status(403).json({ message: "Tech Lead workspace unavailable." });
    const input = await studioInput(req.body, await taskStudioProjects(user.userId));
    if (input.error) return res.status(400).json({ message: input.error });
    const item = await prisma.$transaction(async (tx) => {
      const last = await tx.task.findFirst({ where: { phaseId: input.phase.phaseId }, orderBy: { taskOrder: "desc" } });
      const task = await tx.task.create({ data: {
        title: input.title, description: input.description, priority: input.priority,
        startDate: input.start, deadline: input.end, phaseId: input.phase.phaseId,
        createdById: user.userId, taskOrder: (last?.taskOrder || 0) + 1,
      } });
      return tx.individualTask.create({
        data: {
          title: input.title, description: input.description, priority: input.priority,
          deadline: input.end, taskId: task.taskId, assignedToId: input.lead.userId, assignedById: user.userId,
        },
        include: studioTaskInclude,
      });
    });
    res.status(201).json({ task: studioTaskView(item) });
  } catch (error) {
    console.error("Assign task:", error);
    res.status(500).json({ message: "Unable to assign task." });
  }
});

async function studioOwnedTask(id, userId, projects) {
  const taskId = Number(id);
  if (!Number.isInteger(taskId) || taskId < 1) return null;
  return prisma.individualTask.findFirst({
    where: {
      individualTaskId: taskId, assignedById: userId,
      task: { phase: { projectId: { in: projects.map((p) => p.projectId) } } },
    },
    include: { ...studioTaskInclude, _count: { select: { submissions: true, checklistItems: true } } },
  });
}

app.put("/api/tech-lead/task-studio/:id", requireAuth, async (req, res) => {
  try {
    const user = await techLeadProfileUser(req.auth);
    if (!user) return res.status(403).json({ message: "Tech Lead workspace unavailable." });
    const projects = await taskStudioProjects(user.userId);
    const existing = await studioOwnedTask(req.params.id, user.userId, projects);
    if (!existing) return res.status(404).json({ message: "Task not found." });
    if (existing.status !== "TODO") return res.status(409).json({ message: "Only pending tasks can be edited." });
    const input = await studioInput(req.body, projects);
    if (input.error) return res.status(400).json({ message: input.error });
    const item = await prisma.$transaction(async (tx) => {
      const count = await tx.individualTask.count({ where: { taskId: existing.taskId } });
      if (count !== 1 || existing.task.createdById !== user.userId) return null;
      await tx.task.update({ where: { taskId: existing.taskId }, data: {
        title: input.title, description: input.description, priority: input.priority,
        startDate: input.start, deadline: input.end, phaseId: input.phase.phaseId,
      } });
      return tx.individualTask.update({ where: { individualTaskId: existing.individualTaskId }, data: {
        title: input.title, description: input.description, priority: input.priority,
        deadline: input.end, assignedToId: input.lead.userId,
      }, include: studioTaskInclude });
    });
    if (!item) return res.status(409).json({ message: "This task is shared and cannot be edited here." });
    res.json({ task: studioTaskView(item) });
  } catch (error) {
    console.error("Edit assigned task:", error);
    res.status(500).json({ message: "Unable to edit task." });
  }
});

app.delete("/api/tech-lead/task-studio/:id", requireAuth, async (req, res) => {
  try {
    const user = await techLeadProfileUser(req.auth);
    if (!user) return res.status(403).json({ message: "Tech Lead workspace unavailable." });
    const projects = await taskStudioProjects(user.userId);
    const existing = await studioOwnedTask(req.params.id, user.userId, projects);
    if (!existing) return res.status(404).json({ message: "Task not found." });
    if (existing.status !== "TODO" || existing._count.submissions || existing._count.checklistItems) {
      return res.status(409).json({ message: "Only pending tasks without checklists or submissions can be deleted." });
    }
    const deleted = await prisma.$transaction(async (tx) => {
      const count = await tx.individualTask.count({ where: { taskId: existing.taskId } });
      if (count !== 1 || existing.task.createdById !== user.userId) return false;
      await tx.individualTask.delete({ where: { individualTaskId: existing.individualTaskId } });
      await tx.task.delete({ where: { taskId: existing.taskId } });
      return true;
    });
    if (!deleted) return res.status(409).json({ message: "This task is shared and cannot be deleted here." });
    res.json({ message: "Task deleted." });
  } catch (error) {
    console.error("Delete assigned task:", error);
    res.status(500).json({ message: "Unable to delete task." });
  }
});

// TECH LEAD PROFILE

async function techLeadProfileUser(auth) {
  if (auth?.role !== "TECH_LEAD") return null;
  const user = await userFromAuth(auth);
  if (!user) return null;
  const membership = await prisma.projectMember.findFirst({
    where: { userId: user.userId, endedAt: null, techLead: { isNot: null } },
    select: { membershipId: true },
  });
  return membership ? user : null;
}

function techLeadProfileView(user, role = "TECH_LEAD") {
  return {
    ...publicUser(user, role),
    joiningDate: user.createdAt,
    profileImage: user.profileImage,
  };
}

app.get("/api/tech-lead/profile", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "Please sign in to view your profile." });

    const memberships = await prisma.projectMember.findMany({
      where: { userId: user.userId, endedAt: null, techLead: { isNot: null } },
      include: {
        project: {
          include: {
            phases: { orderBy: { phaseOrder: "asc" } },
            memberships: { where: { endedAt: null }, include: { techLead: true } },
          },
        },
      },
    });
    const projects = [...new Map(memberships.map(({ project }) => [project.projectId, project])).values()];
    const projectIds = projects.map((project) => project.projectId);
    const tasks = await prisma.individualTask.findMany({
      where: { assignedById: user.userId, task: { phase: { projectId: { in: projectIds } } } },
      include: {
        assignedTo: { select: { name: true } },
        task: { select: { phase: { include: { project: { select: { projectName: true } } } } } },
      },
      orderBy: { individualTaskId: "desc" },
    });
    const reviews = await prisma.phaseReview.findMany({
      where: { reviewerUserId: user.userId, reviewedAt: { not: null }, phase: { projectId: { in: projectIds } } },
      include: { phase: { include: { project: { select: { projectName: true } } } } },
      orderBy: { reviewedAt: "desc" },
      take: 5,
    });
    const memberIds = new Set();
    projects.forEach((project) => project.memberships.forEach((member) => {
      if (member.userId !== user.userId) memberIds.add(member.userId);
    }));
    const progress = projects.map((project) => ({
      id: project.projectId,
      name: project.projectName,
      progress: project.phases.length
        ? Math.round(project.phases.filter((phase) => phase.status === "COMPLETED").length / project.phases.length * 100)
        : null,
    }));
    const deadlines = tasks.filter((task) => task.status !== "COMPLETED" && new Date(task.deadline) >= new Date())
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 3)
      .map((task) => ({ id: task.individualTaskId, title: task.title, project: task.task.phase.project.projectName, date: task.deadline }));
    const activity = reviews.map((review) => ({
      id: review.reviewId,
      text: `Reviewed ${review.phase.phaseName} in ${review.phase.project.projectName}`,
      date: review.reviewedAt,
    }));
    res.json({
      profile: techLeadProfileView(user, memberships.length ? "TECH_LEAD" : req.auth.role || "STUDENT"),
      stats: {
        activeProjects: projects.filter((project) => project.status === "ACTIVE").length,
        teamMembers: memberIds.size,
        tasksAssigned: tasks.length,
        tasksCompleted: tasks.filter((task) => task.status === "COMPLETED").length,
      },
      projects: progress,
      deadlines,
      activity,
    });
  } catch (error) {
    console.error("Load Tech Lead profile:", error);
    res.status(500).json({ message: "Unable to load Tech Lead profile." });
  }
});

app.put("/api/tech-lead/profile", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "Please sign in to edit your profile." });
    const { name, email, phone, profileImage } = req.body;
    if (typeof name !== "string" || !name.trim() || typeof email !== "string" || !email.trim()) {
      return res.status(400).json({ message: "Name and email are required." });
    }
    if (profileImage != null && (typeof profileImage !== "string" ||
      !/^data:image\/(png|jpeg|webp);base64,/i.test(profileImage) || profileImage.length > 4000000)) {
      return res.status(400).json({ message: "Choose a PNG, JPEG or WebP image under 3 MB." });
    }
    const updated = await prisma.user.update({
      where: { userId: user.userId },
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: typeof phone === "string" ? phone.trim() || null : null,
        ...(profileImage !== undefined ? { profileImage } : {}),
      },
      include: { department: true },
    });
    const assignment = await prisma.projectMember.findFirst({
      where: { userId: user.userId, endedAt: null, techLead: { isNot: null } },
      select: { membershipId: true },
    });
    res.json({ profile: techLeadProfileView(updated, assignment ? "TECH_LEAD" : req.auth.role || "STUDENT") });
  } catch (error) {
    console.error("Update Tech Lead profile:", error);
    res.status(error.code === "P2002" ? 409 : 500).json({
      message: error.code === "P2002" ? "Email is already in use." : "Unable to update profile.",
    });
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

// TEAM LEAD PROJECTS

app.get("/api/team-lead/my-projects", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({ message: "User account not found." });
    }

    const memberships = await prisma.projectMember.findMany({
      where: {
        userId: user.userId,
        endedAt: null,
        teamLead: { isNot: null },
      },
      include: {
        project: {
          include: {
            phases: { orderBy: { phaseOrder: "asc" } },
          },
        },
      },
    });

    res.json({
      projects: memberships.map(({ project }) => publicProject(project)),
    });
  } catch (error) {
    console.error("Load Team Lead projects:", error);
    res.status(500).json({
      message: "Unable to load Team Lead projects.",
    });
  }
});

// ERROR HANDLER

app.use((error, _req, res, _next) => {
  console.error("Unhandled API error:", error);
  res.status(500).json({ message: "Internal server error" });
});

// START SERVER

const server = app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  await pool.end();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
