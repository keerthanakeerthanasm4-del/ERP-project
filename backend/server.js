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
  "http://localhost:5175",
  "http://127.0.0.1:5175",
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
// TECH LEAD PROFILE - GET


// TECH LEAD PROFILE - GET

app.get("/api/tech-lead/profile", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        message: "User account not found.",
      });
    }

    const techLeadAssignment = await prisma.projectMember.findFirst({
      where: {
        userId: user.userId,
        endedAt: null,
        techLead: { isNot: null },
      },
    });

    if (!techLeadAssignment) {
      return res.status(403).json({
        message: "Tech Lead access only.",
      });
    }

    return res.json({
      profile: {
        name: user.name,
        email: user.email,
        usn: user.usn || "",
        department: user.department?.name || "",
        role: "TECH_LEAD",
        profileImage: user.profileImage || null,
      },
    });
  } catch (error) {
    console.error("Load Tech Lead profile:", error);

    return res.status(500).json({
      message: "Unable to load Tech Lead profile.",
    });
  }
});


// TECH LEAD PROFILE - PUT

app.put("/api/tech-lead/profile", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        message: "User account not found.",
      });
    }

    const techLeadAssignment = await prisma.projectMember.findFirst({
      where: {
        userId: user.userId,
        endedAt: null,
        techLead: { isNot: null },
      },
    });

    if (!techLeadAssignment) {
      return res.status(403).json({
        message: "Tech Lead access only.",
      });
    }

    const { name, email, profileImage } = req.body;

    // Validate name
    if (
      typeof name !== "string" ||
      !name.trim()
    ) {
      return res.status(400).json({
        message: "Name is required.",
      });
    }

    // Validate email
    if (
      typeof email !== "string" ||
      !email.trim()
    ) {
      return res.status(400).json({
        message: "Email is required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Enter a valid email address.",
      });
    }

    // Validate profile image
    if (
      profileImage !== undefined &&
      profileImage !== null
    ) {
      if (
        typeof profileImage !== "string" ||
        !/^data:image\/(png|jpeg|webp);base64,/i.test(profileImage)
      ) {
        return res.status(400).json({
          message: "Invalid profile image.",
        });
      }

      if (profileImage.length > 3900000) {
        return res.status(413).json({
          message: "Profile image is too large.",
        });
      }
    }

    // Update only editable fields.
    const updatedUser = await prisma.user.update({
      where: {
        userId: user.userId,
      },
      data: {
        name: name.trim(),
        email: normalizedEmail,
        ...(profileImage !== undefined
          ? { profileImage }
          : {}),
      },
      include: {
        department: true,
      },
    });

    return res.json({
      message: "Profile updated successfully.",
      profile: {
        name: updatedUser.name,
        email: updatedUser.email,
        usn: updatedUser.usn || "",
        department: updatedUser.department?.name || "",
        role: "TECH_LEAD",
        profileImage: updatedUser.profileImage || null,
      },
    });
  } catch (error) {
    console.error("Update Tech Lead profile:", error);

    if (error.code === "P2002") {
      return res.status(409).json({
        message: "That email address is already in use.",
      });
    }

    return res.status(500).json({
      message: "Unable to update Tech Lead profile.",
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

    const userId = user.userId;
    const now = new Date();

    // Get projects assigned to this Tech Lead.
    const assignments = await prisma.projectMember.findMany({
      where: {
        userId,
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

    // Remove duplicate projects.
    const projectMap = new Map();

    assignments.forEach(({ project }) => {
      projectMap.set(project.projectId, project);
    });

    const assignedProjects = [...projectMap.values()];
    const projectIds = assignedProjects.map((project) => project.projectId);

    // Prepare project information and unique team counts.
    const teamMemberIds = new Set();
    const teamLeadIds = new Set();

    const projects = assignedProjects.map((project) => {
      const members = project.memberships.map((member) => {
        const role = roleForMembership(member);

        if (role === "TEAM_MEMBER") {
          teamMemberIds.add(member.userId);
        }

        if (role === "TEAM_LEAD") {
          teamLeadIds.add(member.userId);
        }

        return {
          ...publicUser(member.user, role),
          role,
          membershipId: member.membershipId,
        };
      });

      return {
        ...publicProject(project),
        phases: project.phases,
        members,
        teamLeads: members
          .filter((member) => member.role === "TEAM_LEAD")
          .map((member) => ({
            user_id: member.user_id,
            name: member.name,
          })),
      };
    });

    // Fetch upcoming individual tasks assigned by this Tech Lead.
    const upcomingDeadlines = projectIds.length
      ? await prisma.individualTask.findMany({
          where: {
            assignedById: userId,
            deadline: { gte: now },
            task: {
              phase: {
                projectId: { in: projectIds },
              },
            },
          },
          include: {
            assignedTo: true,
            task: {
              include: {
                phase: {
                  include: {
                    project: true,
                  },
                },
              },
            },
          },
          orderBy: { deadline: "asc" },
          
        })
      : [];

    const deadlineItems = upcomingDeadlines.map((item) => ({
      id: item.individualTaskId,
      taskName: item.title,
      projectId: item.task.phase.project.projectId,
      projectName: item.task.phase.project.projectName,
      teamLeadName: item.assignedTo.name,
      deadline: item.deadline,
      status: item.status,
    }));

    // Fetch recent actual submissions from assigned projects.
    
    // Fetch all actual submissions from assigned projects.
    const submissions = projectIds.length
      ? await prisma.submission.findMany({
          where: {
            individualTask: {
              task: {
                phase: {
                  projectId: { in: projectIds },
                },
              },
            },
          },
          include: {
            submittedBy: true,
            individualTask: {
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
              },
            },
          },
          orderBy: { submittedAt: "desc" },
        })
      : [];

    // Fetch all actual notifications for this Tech Lead and assigned projects.
    const notifications = await prisma.notification.findMany({
      where: {
        OR: [
          { recipientId: userId },
          ...(projectIds.length
            ? [{ projectId: { in: projectIds } }]
            : []),
        ],
      },
      orderBy: { createdAt: "desc" },
    });

    const submissionActivities = submissions.map((submission) => ({
      id: `submission-${submission.submissionId}`,
      type: "SUBMISSION",
      message: `${submission.submittedBy.name} submitted work: ${submission.individualTask.title}`,
      projectName:
        submission.individualTask.task.phase.project.projectName,
      createdAt: submission.submittedAt,
    }));

    const notificationActivities = notifications.map((notification) => ({
      id: `notification-${notification.notificationId}`,
      type: notification.type,
      message: notification.message,
      createdAt: notification.createdAt,
    }));

    // Combine and sort all available activities by newest first.
    const recentActivities = [
      ...submissionActivities,
      ...notificationActivities,
    ].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );


    // Fetch actual notifications for this Tech Lead and assigned projects.
    

    res.json({
      stats: {
        totalProjects: assignedProjects.length,
        totalTeamMembers: teamMemberIds.size,
        totalTeamLeads: teamLeadIds.size,
      },
      projects,
      projectPreview: projects.slice(0, 3),
      upcomingDeadlines: deadlineItems,
      recentActivities,
      notifications,
    });
  } catch (error) {
    console.error("Load Tech Lead dashboard:", error);

    res.status(500).json({
      message: "Unable to load Tech Lead dashboard.",
    });
  }
});

// TECH LEAD - FETCH TEAM LEAD SUBMISSIONS

app.get("/api/tech-lead/submissions", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({
        message: "User account not found.",
      });
    }

    // Get projects assigned to this Tech Lead
    const assignments = await prisma.projectMember.findMany({
      where: {
        userId: user.userId,
        endedAt: null,
        techLead: { isNot: null },
      },
      select: {
        projectId: true,
      },
    });

    const projectIds = assignments.map(
      (item) => item.projectId
    );

    if (projectIds.length === 0) {
      return res.json({ submissions: [] });
    }

    // Fetch submissions and all related database records
    const submissions = await prisma.submission.findMany({
      where: {
        individualTask: {
          task: {
            phase: {
              projectId: {
                in: projectIds,
              },
            },
          },
        },
      },
      include: {
        submittedBy: {
          select: {
            userId: true,
            name: true,
            email: true,
          },
        },
        files: true,
        reviews: true,
        individualTask: {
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
          },
        },
      },
      orderBy: {
        submittedAt: "desc",
      },
    });

    res.json({ submissions });

  } catch (error) {
    console.error("Fetch Tech Lead submissions:", error);

    res.status(500).json({
      message: "Unable to fetch submissions.",
    });
  }
});

 // TECH LEAD TASK STUDIO - GET

app.get("/api/tech-lead/task-studio", requireAuth, async (req, res) => {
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
              select: {
                phaseId: true,
                phaseName: true,
              },
            },
            memberships: {
              where: { endedAt: null },
              include: {
                user: true,
                teamLead: true,
              },
            },
          },
        },
      },
    });

    const projectMap = new Map();

    assignments.forEach(({ project }) => {
      projectMap.set(project.projectId, project);
    });

    const assignedProjects = [...projectMap.values()];
    const projectIds = assignedProjects.map(
      (project) => project.projectId
    );

    const projects = assignedProjects.map((project) => ({
      id: project.projectId,
      name: project.projectName,
      phases: project.phases.map((phase) => ({
        id: phase.phaseId,
        name: phase.phaseName,
      })),
      teamLeads: project.memberships
        .filter((member) => member.teamLead)
        .map((member) => ({
          userId: member.userId,
          name: member.user.name,
        })),
    }));

    const individualTasks = projectIds.length
      ? await prisma.individualTask.findMany({
          where: {
            assignedById: user.userId,
            task: {
              phase: {
                projectId: { in: projectIds },
              },
            },
          },
          include: {
            assignedTo: true,
            task: {
              include: {
                phase: {
                  include: {
                    project: true,
                  },
                },
              },
            },
          },
          orderBy: { individualTaskId: "desc" },
        })
      : [];

    const tasks = individualTasks.map((item) => ({
      id: item.individualTaskId,
      projectId: item.task.phase.project.projectId,
      phaseId: item.task.phaseId,
      teamLeadId: item.assignedToId,
      title: item.title,
      description: item.description || "",
      priority: item.priority,
      deadline: item.deadline,
      status: item.status,
      projectName: item.task.phase.project.projectName,
      teamLeadName: item.assignedTo.name,
    }));

    res.json({ projects, tasks });
  } catch (error) {
    console.error("Load Tech Lead Task Studio:", error);
    res.status(500).json({
      message: "Unable to load Task Studio data.",
    });
  }
});

 // TECH LEAD TASK STUDIO - CREATE TASK

app.post("/api/tech-lead/task-studio", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({ message: "User account not found." });
    }

    const {
      projectId,
      phaseId,
      teamLeadId,
      title,
      description,
      priority,
      deadline,
    } = req.body;

    if (
      !projectId ||
      !phaseId ||
      !teamLeadId ||
      typeof title !== "string" ||
      !title.trim() ||
      !deadline ||
      !["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority)
    ) {
      return res.status(400).json({
        message: "Complete all required task fields.",
      });
    }

    const parsedPhaseId = Number(phaseId);
    const parsedTeamLeadId = Number(teamLeadId);
    const parsedDeadline = new Date(`${deadline}T00:00:00.000Z`);

    if (
      !Number.isInteger(parsedPhaseId) ||
      !Number.isInteger(parsedTeamLeadId) ||
      Number.isNaN(parsedDeadline.getTime())
    ) {
      return res.status(400).json({
        message: "Invalid phase, Team Lead, or deadline.",
      });
    }

    const techLeadMembership = await prisma.projectMember.findFirst({
      where: {
        userId: user.userId,
        projectId,
        endedAt: null,
        techLead: { isNot: null },
      },
    });

    if (!techLeadMembership) {
      return res.status(403).json({
        message: "You are not assigned as Tech Lead to this project.",
      });
    }

    const phase = await prisma.projectPhase.findFirst({
      where: {
        phaseId: parsedPhaseId,
        projectId,
      },
    });

    if (!phase) {
      return res.status(404).json({
        message: "Selected project phase was not found.",
      });
    }

    const teamLeadMembership = await prisma.projectMember.findFirst({
      where: {
        userId: parsedTeamLeadId,
        projectId,
        endedAt: null,
        teamLead: { isNot: null },
      },
    });

    if (!teamLeadMembership) {
      return res.status(404).json({
        message: "Selected Team Lead is not assigned to this project.",
      });
    }

    const task = await prisma.$transaction(async (tx) => {
      const lastTask = await tx.task.aggregate({
        where: { phaseId: parsedPhaseId },
        _max: { taskOrder: true },
      });

      const createdTask = await tx.task.create({
        data: {
          title: title.trim(),
          description: description?.trim() || null,
          taskOrder: (lastTask._max.taskOrder ?? 0) + 1,
          deadline: parsedDeadline,
          priority,
          phaseId: parsedPhaseId,
          createdById: user.userId,
        },
      });

      const individualTask = await tx.individualTask.create({
        data: {
          title: title.trim(),
          description: description?.trim() || null,
          deadline: parsedDeadline,
          priority,
          taskId: createdTask.taskId,
          assignedToId: parsedTeamLeadId,
          assignedById: user.userId,
        },
        include: {
          assignedTo: true,
          task: {
            include: {
              phase: {
                include: { project: true },
              },
            },
          },
        },
      });

      return individualTask;
    });

    res.status(201).json({
      message: "Task assigned successfully.",
      task: {
        id: task.individualTaskId,
        projectId: task.task.phase.project.projectId,
        phaseId: task.task.phaseId,
        teamLeadId: task.assignedToId,
        title: task.title,
        description: task.description || "",
        priority: task.priority,
        deadline: task.deadline,
        status: task.status,
        projectName: task.task.phase.project.projectName,
        teamLeadName: task.assignedTo.name,
      },
    });
  } catch (error) {
    console.error("Create Tech Lead task:", error);
    res.status(500).json({
      message: "Unable to assign task.",
    });
  }
});
 // TECH LEAD TASK STUDIO - UPDATE TASK


 // TECH LEAD TASK STUDIO - UPDATE TASK

app.put("/api/tech-lead/task-studio/:id", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);
    const taskId = Number(req.params.id);

    if (!user) {
      return res.status(401).json({
        message: "User account not found.",
      });
    }

    if (!Number.isInteger(taskId) || taskId < 1) {
      return res.status(400).json({
        message: "Invalid task ID.",
      });
    }

    const {
      projectId,
      phaseId,
      teamLeadId,
      title,
      description,
      priority,
      deadline,
    } = req.body;

    if (
      !projectId ||
      !phaseId ||
      !teamLeadId ||
      typeof title !== "string" ||
      !title.trim() ||
      !deadline ||
      !["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority)
    ) {
      return res.status(400).json({
        message: "Complete all required task fields.",
      });
    }

    const parsedPhaseId = Number(phaseId);
    const parsedTeamLeadId = Number(teamLeadId);
    const parsedDeadline = new Date(`${deadline}T00:00:00.000Z`);

    if (
      !Number.isInteger(parsedPhaseId) ||
      !Number.isInteger(parsedTeamLeadId) ||
      Number.isNaN(parsedDeadline.getTime())
    ) {
      return res.status(400).json({
        message: "Invalid phase, Team Lead, or deadline.",
      });
    }

    // Verify ownership and active Tech Lead project membership.
    const existingTask = await prisma.individualTask.findFirst({
      where: {
        individualTaskId: taskId,
        assignedById: user.userId,
        task: {
          phase: {
            project: {
              memberships: {
                some: {
                  userId: user.userId,
                  endedAt: null,
                  techLead: { isNot: null },
                },
              },
            },
          },
        },
      },
    });

    if (!existingTask) {
      return res.status(404).json({
        message:
          "Task not found or you do not have permission to edit it.",
      });
    }

    // Only pending tasks can be edited.
    if (existingTask.status !== "TODO") {
      return res.status(409).json({
        message: "Only pending tasks can be edited.",
      });
    }

    // Verify Tech Lead assignment to the selected project.
    const techLeadMembership = await prisma.projectMember.findFirst({
      where: {
        userId: user.userId,
        projectId,
        endedAt: null,
        techLead: { isNot: null },
      },
    });

    if (!techLeadMembership) {
      return res.status(403).json({
        message: "You are not assigned as Tech Lead to this project.",
      });
    }

    // Verify selected phase belongs to selected project.
    const phase = await prisma.projectPhase.findFirst({
      where: {
        phaseId: parsedPhaseId,
        projectId,
      },
    });

    if (!phase) {
      return res.status(404).json({
        message: "Selected project phase was not found.",
      });
    }

    // Verify selected Team Lead belongs to selected project.
    const teamLeadMembership = await prisma.projectMember.findFirst({
      where: {
        userId: parsedTeamLeadId,
        projectId,
        endedAt: null,
        teamLead: { isNot: null },
      },
    });

    if (!teamLeadMembership) {
      return res.status(404).json({
        message: "Selected Team Lead is not assigned to this project.",
      });
    }

    // Update only if the task is still pending.
    const updatedTask = await prisma.$transaction(async (tx) => {
      const updateResult = await tx.individualTask.updateMany({
        where: {
          individualTaskId: taskId,
          assignedById: user.userId,
          status: "TODO",
        },
        data: {
          title: title.trim(),
          description: description?.trim() || null,
          deadline: parsedDeadline,
          priority,
          assignedToId: parsedTeamLeadId,
        },
      });

      if (updateResult.count !== 1) {
        return null;
      }

      await tx.task.update({
        where: {
          taskId: existingTask.taskId,
        },
        data: {
          title: title.trim(),
          description: description?.trim() || null,
          deadline: parsedDeadline,
          priority,
          phaseId: parsedPhaseId,
        },
      });

      return tx.individualTask.findUnique({
        where: {
          individualTaskId: taskId,
        },
        include: {
          assignedTo: true,
          task: {
            include: {
              phase: {
                include: {
                  project: true,
                },
              },
            },
          },
        },
      });
    });

    if (!updatedTask) {
      return res.status(409).json({
        message: "This task is no longer pending and cannot be edited.",
      });
    }

    res.json({
      message: "Task updated successfully.",
      task: {
        id: updatedTask.individualTaskId,
        projectId: updatedTask.task.phase.project.projectId,
        phaseId: updatedTask.task.phaseId,
        teamLeadId: updatedTask.assignedToId,
        title: updatedTask.title,
        description: updatedTask.description || "",
        priority: updatedTask.priority,
        deadline: updatedTask.deadline,
        status: updatedTask.status,
        projectName: updatedTask.task.phase.project.projectName,
        teamLeadName: updatedTask.assignedTo.name,
      },
    });

  } catch (error) {
    console.error("Update Tech Lead task:", error);

    res.status(500).json({
      message: "Unable to update task.",
    });
  }
});

   
 // TECH LEAD TASK STUDIO - DELETE TASK


     
   
 // TECH LEAD TASK STUDIO - DELETE TASK

app.delete("/api/tech-lead/task-studio/:id", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);
    const taskId = Number(req.params.id);

    if (!user) {
      return res.status(401).json({
        message: "User account not found.",
      });
    }

    if (!Number.isInteger(taskId) || taskId < 1) {
      return res.status(400).json({
        message: "Invalid task ID.",
      });
    }

    // Verify ownership and active Tech Lead project membership.
    const existingTask = await prisma.individualTask.findFirst({
      where: {
        individualTaskId: taskId,
        assignedById: user.userId,
        task: {
          phase: {
            project: {
              memberships: {
                some: {
                  userId: user.userId,
                  endedAt: null,
                  techLead: { isNot: null },
                },
              },
            },
          },
        },
      },
      include: {
        _count: {
          select: {
            submissions: true,
            checklistItems: true,
          },
        },
      },
    });

    if (!existingTask) {
      return res.status(404).json({
        message:
          "Task not found or you do not have permission to delete it.",
      });
    }

    // Only pending tasks can be deleted.
    if (existingTask.status !== "TODO") {
      return res.status(409).json({
        message: "Only pending tasks can be deleted.",
      });
    }

    // Protect tasks that already have submissions.
    if (existingTask._count.submissions > 0) {
      return res.status(409).json({
        message:
          "This task cannot be deleted because it already has submissions.",
      });
    }

    // Protect tasks that already have checklist items.
    if (existingTask._count.checklistItems > 0) {
      return res.status(409).json({
        message:
          "This task cannot be deleted because it already has checklist items.",
      });
    }

    const deleted = await prisma.$transaction(async (tx) => {
      // Recheck dependent records inside the transaction.
      const currentTask = await tx.individualTask.findUnique({
        where: {
          individualTaskId: taskId,
        },
        include: {
          _count: {
            select: {
              submissions: true,
              checklistItems: true,
            },
          },
        },
      });

      if (
        !currentTask ||
        currentTask.assignedById !== user.userId ||
        currentTask.status !== "TODO" ||
        currentTask._count.submissions > 0 ||
        currentTask._count.checklistItems > 0
      ) {
        return false;
      }

      // Delete only while the task remains pending.
      const deleteResult = await tx.individualTask.deleteMany({
        where: {
          individualTaskId: taskId,
          assignedById: user.userId,
          status: "TODO",
        },
      });

      if (deleteResult.count !== 1) {
        return false;
      }

      // Delete the parent task only when no assignments remain.
      const remainingAssignments = await tx.individualTask.count({
        where: {
          taskId: currentTask.taskId,
        },
      });

      if (remainingAssignments === 0) {
        await tx.task.delete({
          where: {
            taskId: currentTask.taskId,
          },
        });
      }

      return true;
    });

    if (!deleted) {
      return res.status(409).json({
        message:
          "This task can no longer be deleted. It may have been updated or used.",
      });
    }

    res.json({
      message: "Task deleted successfully.",
    });

  } catch (error) {
    console.error("Delete Tech Lead task:", error);

    res.status(500).json({
      message: "Unable to delete task.",
    });
  }
});


// TEAM LEAD - ASSIGNED TASKS

app.get("/api/team-lead/assigned-tasks", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);

    if (!user) {
      return res.status(401).json({ message: "User account not found." });
    }

    const tasks = await prisma.individualTask.findMany({
      where: {
        assignedToId: user.userId,
        task: {
          phase: {
            project: {
              memberships: {
                some: {
                  userId: user.userId,
                  endedAt: null,
                  teamLead: { isNot: null },
                },
              },
            },
          },
        },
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
          orderBy: { itemOrder: "asc" },
        },
      },
      orderBy: { deadline: "asc" },
    });

    res.json({
      tasks: tasks.map((item) => ({
        id: item.individualTaskId,
        title: item.title,
        description: item.description || "",
        priority: item.priority,
        deadline: item.deadline,
        status: item.status,
        projectId: item.task.phase.project.projectId,
        projectName: item.task.phase.project.projectName,
        phaseId: item.task.phase.phaseId,
        phaseName: item.task.phase.phaseName,
        checklistItems: item.checklistItems,
      })),
    });
  } catch (error) {
    console.error("Load Team Lead assigned tasks:", error);
    res.status(500).json({
      message: "Unable to load assigned tasks.",
    });
  }
});

// TEAM LEAD - SUBMIT TASK

app.post("/api/team-lead/tasks/:id/submit", requireAuth, async (req, res) => {
  try {
    const user = await userFromAuth(req.auth);
    const taskId = Number(req.params.id);
    const { description } = req.body;

    if (!user) {
      return res.status(401).json({ message: "User account not found." });
    }

    if (!Number.isInteger(taskId) || taskId < 1) {
      return res.status(400).json({ message: "Invalid task ID." });
    }

    if (typeof description !== "string" || !description.trim()) {
      return res.status(400).json({
        message: "Please provide a submission description.",
      });
    }

    const assignedTask = await prisma.individualTask.findFirst({
      where: {
        individualTaskId: taskId,
        assignedToId: user.userId,
        task: {
          phase: {
            project: {
              memberships: {
                some: {
                  userId: user.userId,
                  endedAt: null,
                  teamLead: { isNot: null },
                },
              },
            },
          },
        },
      },
    });

    if (!assignedTask) {
      return res.status(404).json({
        message: "Assigned task not found.",
      });
    }

    const submission = await prisma.submission.create({
      data: {
        description: description.trim(),
        individualTaskId: taskId,
        submittedById: user.userId,
      },
    });

    res.status(201).json({
      message: "Task submitted successfully.",
      submission,
    });
  } catch (error) {
    console.error("Submit Team Lead task:", error);
    res.status(500).json({
      message: "Unable to submit task.",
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
