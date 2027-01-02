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
import { registerTeamMemberRoutes } from "./Routes/TeamMemberapi.js";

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

async function generateTeamLeadDraft({ kind, projectName, category = "", context = "", phaseName = "" }) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw Object.assign(new Error("Set OPENAI_API_KEY in backend/.env and restart the backend."), { status: 503 });
  if (kind !== "checklist" || typeof projectName !== "string" || !projectName.trim() || projectName.length > 200 ||
      [category, context, phaseName].some(value => typeof value !== "string" || value.length > 4000) || !phaseName.trim()) {
    throw Object.assign(new Error("Provide a project name and phase name to generate checklist suggestions."), { status: 400 });
  }
  const schema = { type: "object", properties: { items: { type: "array", items: { type: "string" } } }, required: ["items"], additionalProperties: false };
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", signal: AbortSignal.timeout(60000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4.1-mini", store: false,
        instructions: "Draft 3 to 7 concise, actionable checklist titles for the specified project phase. Follow the supplied project and phase context. Do not invent dates or people.",
        input: JSON.stringify({ projectName, phaseName, context }),
        text: { format: { type: "json_schema", name: "team_lead_draft", strict: true, schema } },
      }),
    });
    if (!response.ok) throw new Error("OpenAI request failed");
    const result = await response.json();
    const output = result.output?.flatMap(item => item.content ?? []).find(item => item.type === "output_text")?.text;
    const items = JSON.parse(output).items;
    if (!Array.isArray(items) || !items.length || items.length > 10 || !items.every(item => typeof item === "string" && item.trim())) throw new Error("Invalid draft");
    return items;
  } catch {
    throw Object.assign(new Error("OpenAI could not generate suggestions. Check the backend configuration and try again."), { status: 502 });
  }
}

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

async function teamLeadUserFromAuth(auth) {
  return userFromAuth(auth);
}

async function legacyProjectRole(userId, projectId, role) {
  const membership = await prisma.projectMember.findFirst({
    where: { userId, projectId, endedAt: null },
    include: { teamLead: true, techLead: true, teamMember: true },
  });
  return roleForMembership(membership) === role;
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
  if (!member) return "UNASSIGNED";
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
      prisma.projectLeadAccount.findUnique({ where: { email: normalizedEmail }, include: { department: true } }),
      prisma.user.findUnique({ where: { email: normalizedEmail }, include: { department: true, hodAppointment: true } }),
    ]);
    if (lead && await bcrypt.compare(password, lead.passwordHash)) {
      return res.json({ message: "Login successful", token: signProjectLead(lead), user: {
        user_id: lead.accountId, name: lead.name, email: lead.email, usn: null,
        role: "PROJECT_LEAD", department: lead.department.name,
      } });
    }
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: "Invalid email or password" });
    let role = user.hodAppointment ? "HOD" : "STUDENT";
    if (!user.hodAppointment) {
      const memberships = await prisma.projectMember.findMany({
        where: { userId: user.userId, endedAt: null },
        include: { teamLead: true, techLead: true, teamMember: true },
      });
      if (memberships.some((membership) => membership.teamLead)) role = "TEAM_LEAD";
      else if (memberships.some((membership) => membership.techLead)) role = "TECH_LEAD";
      else if (memberships.some((membership) => membership.teamMember)) role = "TEAM_MEMBER";
    }
    res.json({ message: "Login successful", token: signUser(user, role), user: publicUser(user, role) });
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

    const activeMemberships = user.hodAppointment
      ? []
      : await prisma.projectMember.findMany({
          where: { userId: user.userId, endedAt: null },
          include: { teamLead: true, techLead: true, teamMember: true },
        });
    const role = user.hodAppointment
      ? "HOD"
      : activeMemberships.some((membership) => membership.techLead)
        ? "TECH_LEAD"
        : activeMemberships.some((membership) => membership.teamLead)
          ? "TEAM_LEAD"
          : activeMemberships.some((membership) => membership.teamMember)
            ? "TEAM_MEMBER"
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

app.get("/api/project-lead/notifications", requireProjectLead, async (req, res) => {
  try {
    const accountId = await resolveProjectLeadAccountId(req.auth);
    if (!accountId) return res.status(403).json({ message: "Project Lead access only." });
    const notifications = await prisma.notification.findMany({ where: { recipientPLId: accountId }, orderBy: { createdAt: "desc" }, take: 20, include: { project: { select: { projectName: true } } } });
    res.json({ notifications });
  } catch (error) {
    console.error("Load Project Lead notifications:", error);
    res.status(500).json({ message: "Unable to load notifications." });
  }
});

app.patch("/api/project-lead/notifications/:notificationId/read", requireProjectLead, async (req, res) => {
  try {
    const accountId = await resolveProjectLeadAccountId(req.auth);
    if (!accountId) return res.status(403).json({ message: "Project Lead access only." });
    const notificationId = Number(req.params.notificationId);
    if (!Number.isInteger(notificationId) || notificationId < 1) return res.status(400).json({ message: "Invalid notification." });
    const result = await prisma.notification.updateMany({ where: { notificationId, recipientPLId: accountId, readAt: null }, data: { readAt: new Date() } });
    if (!result.count) return res.status(404).json({ message: "Unread notification not found." });
    res.json({ message: "Notification marked as read." });
  } catch (error) {
    console.error("Mark Project Lead notification read:", error);
    res.status(500).json({ message: "Unable to update notification." });
  }
});

app.patch("/api/project-lead/notifications/read-all", requireProjectLead, async (req, res) => {
  try {
    const accountId = await resolveProjectLeadAccountId(req.auth);
    if (!accountId) return res.status(403).json({ message: "Project Lead access only." });
    await prisma.notification.updateMany({ where: { recipientPLId: accountId, readAt: null }, data: { readAt: new Date() } });
    res.json({ message: "All notifications marked as read." });
  } catch (error) {
    console.error("Mark Project Lead notifications read:", error);
    res.status(500).json({ message: "Unable to update notifications." });
  }
});

app.get("/api/project-lead/meetings", requireProjectLead, async (req, res) => {
  try {
    const lead = await projectLeadFromAuth(req.auth);
    if (!lead) return res.status(403).json({ message: "Project Lead access only." });
    const meetings = await prisma.meeting.findMany({ where: { requestedByPLId: lead.accountId }, include: { project: true }, orderBy: { startAt: "desc" } });
    res.json({ meetings: meetings.map(meetingView) });
  } catch (error) {
    console.error("Load Project Lead meetings:", error);
    res.status(500).json({ message: "Unable to load meetings." });
  }
});

app.post("/api/project-lead/meetings", requireProjectLead, async (req, res) => {
  try {
    const lead = await projectLeadFromAuth(req.auth);
    if (!lead) return res.status(403).json({ message: "Project Lead access only." });
    const { title, projectId, date, startTime, endTime, venue } = req.body;
    if (![title, date, startTime, endTime, venue].every((value) => typeof value === "string" && value.trim())) return res.status(400).json({ message: "Complete all meeting fields." });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) || endTime <= startTime) return res.status(400).json({ message: "Enter a valid date and time range." });
    const startAt = new Date(`${date}T${startTime}:00+05:30`);
    const endAt = new Date(`${date}T${endTime}:00+05:30`);
    if (startAt <= new Date()) return res.status(400).json({ message: "You cannot request a meeting in the past." });
    const project = projectId ? await prisma.project.findFirst({ where: { projectId, projectLeadAccountId: lead.accountId } }) : null;
    if (projectId && !project) return res.status(400).json({ message: "Selected project was not found in your projects." });
    const overlap = await prisma.meeting.findFirst({ where: { departmentId: lead.departmentId, startAt: { lt: endAt }, endAt: { gt: startAt }, status: { notIn: ["CANCELLED", "REJECTED"] } } });
    if (overlap) return res.status(409).json({ message: "A meeting is already scheduled during this time." });
    const meeting = await prisma.meeting.create({ data: { title: title.trim(), startAt, endAt, venue: venue.trim(), departmentId: lead.departmentId, projectId: project?.projectId || null, requestedByPLId: lead.accountId } });
    const hod = await prisma.hOD.findUnique({ where: { departmentId: lead.departmentId }, select: { userId: true } });
    if (hod) await prisma.notification.create({ data: { type: "MEETING", message: `${lead.name} requested a meeting: ${meeting.title}.`, recipientId: hod.userId, projectId: project?.projectId || null } });
    res.status(201).json({ message: "Meeting request sent to the HOD.", meeting: meetingView({ ...meeting, project }) });
  } catch (error) {
    console.error("Create Project Lead meeting request:", error);
    res.status(500).json({ message: "Unable to request meeting." });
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

async function notifyHodOfProject(departmentId, projectId, message) {
  try {
    const hod = await prisma.hOD.findUnique({ where: { departmentId }, select: { userId: true } });
    if (hod) await prisma.notification.create({ data: { type: "PROJECT", recipientId: hod.userId, projectId, message } });
  } catch (error) {
    console.error("HOD project notification:", error);
  }
}

app.post("/api/project-lead/projects", requireProjectLead, async (req, res) => {
  try {
    const lead = await projectLeadFromAuth(req.auth);

    if (!lead) {
      return res.status(403).json({ message: "Project Lead access only." });
    }

    const { name, projectId, deadline, description } = req.body;
    if (!name?.trim() || !projectId?.trim()) return res.status(400).json({ message: "Project name and ID are required." });
    const parsedDeadline = deadline ? new Date(`${deadline}T00:00:00.000Z`) : null;
    if (deadline && Number.isNaN(parsedDeadline.getTime())) return res.status(400).json({ message: "Enter a valid deadline." });
    const project = await prisma.project.create({ data: { projectId: projectId.trim(), projectName: name.trim(), description: description?.trim() || null, deadline: parsedDeadline, departmentId: lead.departmentId, projectLeadAccountId: lead.accountId } });
    await notifyHodOfProject(lead.departmentId, project.projectId, `Project created: ${project.projectName}.`);
    res.status(201).json({ message: "Project created successfully.", project: publicProject(project) });
  } catch (error) {
    console.error("Create project:", error);
    res.status(error.code === "P2002" ? 409 : 500).json({
      message: error.code === "P2002"
        ? "That project ID is already in use."
        : "Unable to create project.",
    });
  }
});

app.patch("/api/project-lead/projects/:projectId", requireProjectLead, async (req, res) => {
  try {
    const accountId = await resolveProjectLeadAccountId(req.auth);
    if (!accountId) return res.status(403).json({ message: "Project Lead access only." });
    const currentId = req.params.projectId;
    const project = await prisma.project.findFirst({ where: { projectId: currentId, projectLeadAccountId: accountId } });
    if (!project) return res.status(404).json({ message: "Project not found." });

    const { projectId, deadline, status } = req.body;
    const nextId = typeof projectId === "string" ? projectId.trim() : "";
    if (!nextId || nextId.length > 64) return res.status(400).json({ message: "Enter a project ID (up to 64 characters)." });
    if (deadline && (typeof deadline !== "string" || Number.isNaN(new Date(`${deadline}T00:00:00.000Z`).getTime()))) return res.status(400).json({ message: "Enter a valid deadline." });
    if (!["ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"].includes(status)) return res.status(400).json({ message: "Choose a valid project status." });

    const updated = await prisma.project.update({
      where: { projectId: currentId },
      data: {
        projectId: nextId,
        deadline: deadline ? new Date(`${deadline}T00:00:00.000Z`) : null,
        status,
      },
    });
    await notifyHodOfProject(updated.departmentId, updated.projectId, `Project updated: ${updated.projectName}.`);
    res.json({ message: "Project details updated.", project: publicProject(updated) });
  } catch (error) {
    console.error("Update project details:", error);
    if (error.code === "P2002") return res.status(409).json({ message: "That project ID is already in use." });
    if (error.code === "P2003") return res.status(409).json({ message: "This project ID is linked to project activity and cannot be changed. Deadline and status can still be updated." });
    res.status(500).json({ message: "Unable to update project details." });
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

// Project Leads review phases submitted by the assigned Team Lead.
app.get("/api/project-lead/projects/:projectId/phases", requireProjectLead, async (req, res) => {
  try {
    const accountId = await resolveProjectLeadAccountId(req.auth);
    if (!accountId) return res.status(403).json({ message: "Project Lead access only." });
    const project = await prisma.project.findFirst({ where: { projectId: req.params.projectId, projectLeadAccountId: accountId }, select: { projectId: true } });
    if (!project) return res.status(404).json({ message: "Project not found." });
    const phases = await prisma.projectPhase.findMany({ where: { projectId: project.projectId }, orderBy: { phaseOrder: "asc" }, include: { createdBy: { select: { userId: true, name: true } }, reviews: { where: { reviewerRole: "PL", reviewerPLId: accountId }, orderBy: { reviewedAt: "desc" }, take: 1 } } });
    res.json({ phases });
  } catch (error) {
    console.error("Load project phases:", error);
    res.status(500).json({ message: "Unable to load project phases." });
  }
});

app.post("/api/project-lead/projects/:projectId/phases/:phaseId/review", requireProjectLead, async (req, res) => {
  try {
    const accountId = await resolveProjectLeadAccountId(req.auth);
    if (!accountId) return res.status(403).json({ message: "Project Lead access only." });
    const project = await prisma.project.findFirst({ where: { projectId: req.params.projectId, projectLeadAccountId: accountId }, select: { projectId: true } });
    if (!project) return res.status(404).json({ message: "Project not found." });
    const phaseId = Number(req.params.phaseId);
    if (!Number.isInteger(phaseId) || phaseId < 1) return res.status(400).json({ message: "Invalid phase." });
    const phase = await prisma.projectPhase.findFirst({ where: { phaseId, projectId: project.projectId } });
    if (!phase) return res.status(404).json({ message: "Phase not found." });
    if (phase.status !== "PENDING_REVIEW") return res.status(409).json({ message: "This phase is not waiting for review." });
    const decision = req.body.decision;
    if (!["APPROVED", "CHANGES_REQUESTED"].includes(decision)) return res.status(400).json({ message: "Choose approve or request changes." });
    const feedback = typeof req.body.feedback === "string" ? req.body.feedback.trim() || null : null;
    const existingReview = await prisma.phaseReview.findFirst({ where: { phaseId, phaseVersion: phase.version, reviewerRole: "PL", reviewerPLId: accountId } });
    if (existingReview && existingReview.decision !== "PENDING") return res.status(409).json({ message: "You have already reviewed this phase version." });
    const updatedPhase = await prisma.$transaction(async (tx) => {
      if (existingReview) {
        await tx.phaseReview.update({ where: { reviewId: existingReview.reviewId }, data: { decision, feedback, reviewedAt: new Date() } });
      } else {
        await tx.phaseReview.create({ data: { phaseId, phaseVersion: phase.version, reviewerRole: "PL", decision, feedback, reviewedAt: new Date(), reviewerPLId: accountId } });
      }
      return tx.projectPhase.update({ where: { phaseId }, data: { status: decision, updatedByPLId: accountId } });
    });
    await prisma.notification.create({ data: { type: "PHASE", message: `Your phase ${updatedPhase.phaseOrder}: ${updatedPhase.phaseName} ${decision === "APPROVED" ? "was approved by the Project Lead" : "was returned with requested changes"}.${feedback ? ` Feedback: ${feedback}` : ""}`, recipientId: updatedPhase.createdById, projectId: updatedPhase.projectId } });
    res.json({ message: decision === "APPROVED" ? "Project Lead approval saved." : "Changes requested.", phase: updatedPhase });
  } catch (error) {
    console.error("Review project phase:", error);
    res.status(500).json({ message: "Unable to save phase review." });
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
    const { title, project, project_id, date, startTime, endTime, venue } = req.body;
    if (![title, date, startTime, endTime, venue].every((value) => typeof value === "string" && value.trim())) return res.status(400).json({ message: "Complete all meeting fields." });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) || endTime <= startTime) return res.status(400).json({ message: "Enter a valid date and time range." });
    if (startTime < "08:00" || endTime > "17:00") return res.status(400).json({ message: "Meetings must be scheduled between 8:00 AM and 5:00 PM." });
    const startAt = new Date(`${date}T${startTime}:00+05:30`);
    const endAt = new Date(`${date}T${endTime}:00+05:30`);
    if (startAt <= new Date()) return res.status(400).json({ message: "You cannot schedule a meeting in the past." });
    const overlap = await prisma.meeting.findFirst({ where: { departmentId: req.hod.departmentId, startAt: { lt: endAt }, endAt: { gt: startAt }, status: { notIn: ["CANCELLED", "REJECTED"] } } });
    if (overlap) return res.status(409).json({ message: "A meeting is already scheduled during this time." });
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
    const meeting = await prisma.meeting.updateMany({ where: { meetingId, departmentId: req.hod.departmentId }, data: { status, reviewedById: req.hod.userId, reviewedAt: new Date() } });
    if (!meeting.count) return res.status(404).json({ message: "Meeting not found." });
    const updated = await prisma.meeting.findUnique({ where: { meetingId }, include: { project: true } });
    res.json({ message: "Meeting status updated.", meeting: meetingView(updated) });
  } catch (error) { console.error("Update HOD meeting status:", error); res.status(500).json({ message: "Failed to update meeting status." }); }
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

      await tx.notification.create({ data: {
        type: "TASK", message: `Technical task received: ${title.trim()}`,
        recipientId: parsedTeamLeadId, projectId,
      } });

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

app.post("/api/team-lead/ai-drafts", requireAuth, async (req, res) => {
  try {
    const items = await generateTeamLeadDraft(req.body || {});
    res.json({ items });
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message || "Unable to generate drafts." });
  }
});

app.get("/api/team-lead/my-projects", requireAuth, async (req, res) => {
  try {
    const user = await teamLeadUserFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "User account not found." });
    // Load all active Team Lead projects with the records used by the Team Lead workspace.
    const userPublicFields = { userId: true, name: true, usn: true, email: true, profileImage: true };
    const projects = await prisma.project.findMany({
      where: { memberships: { some: { userId: user.userId, endedAt: null, teamLead: { isNot: null } } } },
      orderBy: { createdAt: "desc" },
      include: {
        projectLeadAccount: { select: { accountId: true, name: true, email: true } },
        meetings: { orderBy: { startAt: "asc" } },
        memberships: { where: { endedAt: null }, include: { user: { select: userPublicFields }, teamLead: true, techLead: true, teamMember: true } },
        phases: {
          orderBy: { phaseOrder: "asc" },
          include: {
            reviews: { orderBy: { reviewedAt: "desc" } },
            tasks: {
              orderBy: { taskOrder: "asc" },
              include: {
                individualTasks: {
                  orderBy: { individualTaskId: "asc" },
                  include: {
                    assignedTo: { select: userPublicFields },
                    assignedBy: { select: userPublicFields },
                    checklistItems: { orderBy: { itemOrder: "asc" } },
                    submissions: {
                      orderBy: { submittedAt: "desc" },
                      include: { submittedBy: { select: userPublicFields }, files: true, reviews: { orderBy: { reviewedAt: "desc" }, include: { reviewerUser: { select: userPublicFields }, reviewerPL: { select: { accountId: true, name: true, email: true } } } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    const notifications = await prisma.notification.findMany({ where: { recipientId: user.userId }, orderBy: { createdAt: "desc" }, take: 30 });
    res.json({
      isTeamLead: projects.length > 0,
      me: { userId: user.userId, user_id: user.userId, name: user.name, usn: user.usn, email: user.email, profileImage: user.profileImage },
      notifications,
      projects: projects.map((project) => ({ ...publicProject(project), projectLead: project.projectLeadAccount, memberships: project.memberships, phases: project.phases, meetings: project.meetings.map(meetingView) })),
    });
  } catch (error) {
    console.error("Load Team Lead projects:", error);
    res.status(500).json({ message: "Unable to load Team Lead projects." });
  }
});

app.post("/api/team-lead/projects/:projectId/meetings", requireAuth, async (req, res) => {
  try {
    const user = await teamLeadUserFromAuth(req.auth);
    const { projectId } = req.params;
    if (!user || !await legacyProjectRole(user.userId, projectId, "TEAM_LEAD")) {
      return res.status(403).json({ message: "Team Lead assignment required for this project." });
    }
    const { title, date, startTime, endTime, venue } = req.body;
    if (![title, date, startTime, endTime, venue].every(v => typeof v === "string" && v.trim()) ||
        title.trim().length > 160 || venue.trim().length > 200 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) || endTime <= startTime) {
      return res.status(400).json({ message: "Enter a title, venue and valid meeting date and time range." });
    }
    const startAt = new Date(`${date}T${startTime}:00+05:30`);
    const endAt = new Date(`${date}T${endTime}:00+05:30`);
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || startAt <= new Date()) {
      return res.status(400).json({ message: "Choose a valid future meeting time." });
    }
    const project = await prisma.project.findUnique({ where: { projectId } });
    if (!project) return res.status(404).json({ message: "Project not found." });
    const meeting = await prisma.$transaction(async tx => {
      const created = await tx.meeting.create({ data: {
        title: title.trim(), startAt, endAt, venue: venue.trim(), projectId,
        departmentId: project.departmentId, requestedByUserId: user.userId,
      } });
      await tx.notification.create({ data: {
        type: "MEETING", message: `${user.name} requested a meeting: ${created.title}.`,
        recipientPLId: project.projectLeadAccountId, projectId,
      } });
      return created;
    });
    res.status(201).json({ meeting: meetingView(meeting) });
  } catch (error) {
    console.error("Request Team Lead meeting:", error);
    res.status(500).json({ message: "Unable to request meeting." });
  }
});

app.put("/api/team-lead/profile", requireAuth, async (req, res) => {
  try {
    const user = await teamLeadUserFromAuth(req.auth);
    if (!user) return res.status(404).json({ message: "Profile not found." });
    const { name, username, email, profileImage } = req.body;
    const data = {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim() || name.trim().length > 120) return res.status(400).json({ message: "Enter a valid name." });
      data.name = name.trim();
    }
    if (username !== undefined) {
      if (typeof username !== "string" || username.length > 80) return res.status(400).json({ message: "Enter a valid username." });
      data.usn = username.trim() || null;
    }
    if (email !== undefined) {
      if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ message: "Enter a valid email." });
      data.email = email.trim();
    }
    if (profileImage !== undefined) {
      if (profileImage !== null && (typeof profileImage !== "string" || profileImage.length > 2800000 ||
          !/^data:image\/(png|jpeg|webp);base64,/.test(profileImage))) {
        return res.status(400).json({ message: "Choose a PNG, JPEG or WebP image under 2 MB." });
      }
      data.profileImage = profileImage;
    }
    if (!Object.keys(data).length) return res.status(400).json({ message: "No profile changes supplied." });
    await prisma.user.update({ where: { userId: user.userId }, data });
    res.json({ message: "Profile updated." });
  } catch (error) {
    if (error.code === "P2002") return res.status(409).json({ message: "That email or username is already in use." });
    console.error("Update Team Lead profile:", error);
    res.status(500).json({ message: "Unable to update profile." });
  }
});

app.post("/api/team-lead/projects/:projectId/phases", requireAuth, async (req, res) => {
  try {
    const user = await teamLeadUserFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "User account not found." });
    const projectId = req.params.projectId;
    if (!await legacyProjectRole(user.userId, projectId, "TEAM_LEAD")) return res.status(403).json({ message: "Team Lead access is required for this project." });
    const phaseName = typeof req.body.phaseName === "string" ? req.body.phaseName.trim() : "";
    const deadline = req.body.deadline ? new Date(`${req.body.deadline}T00:00:00.000Z`) : null;
    if (!phaseName || phaseName.length > 120 || !deadline || Number.isNaN(deadline.getTime())) return res.status(400).json({ message: "Enter a phase name and valid deadline." });
    const project = await prisma.project.findUnique({ where: { projectId }, include: { memberships: { where: { endedAt: null }, include: { techLead: true } } } });
    if (!project) return res.status(404).json({ message: "Project not found." });
    const technicalLeadIds = [...new Set(project.memberships.filter((membership) => membership.techLead).map((membership) => membership.userId))];
    const phase = await prisma.$transaction(async (tx) => {
      const order = await tx.projectPhase.aggregate({ where: { projectId }, _max: { phaseOrder: true } });
      const created = await tx.projectPhase.create({ data: {
        phaseName, phaseOrder: (order._max.phaseOrder || 0) + 1, deadline, status: "PENDING_REVIEW",
        source: "MANUAL", projectId, createdById: user.userId,
      } });
      await tx.phaseReview.create({ data: { phaseId: created.phaseId, phaseVersion: created.version, reviewerRole: "PL", reviewerPLId: project.projectLeadAccountId } });
      for (const reviewerUserId of technicalLeadIds) {
        await tx.phaseReview.create({ data: { phaseId: created.phaseId, phaseVersion: created.version, reviewerRole: "TECH_LEAD", reviewerUserId } });
      }
      return created;
    });
    await prisma.notification.create({ data: { type: "PHASE", message: `${user.name} submitted phase ${phase.phaseOrder}: ${phase.phaseName} for review.`, recipientPLId: project.projectLeadAccountId, projectId } });
    await Promise.all(technicalLeadIds.map((recipientId) => prisma.notification.create({ data: { type: "PHASE", message: `Phase ${phase.phaseOrder}: ${phase.phaseName} is ready for your technical review.`, recipientId, projectId } })));
    res.status(201).json({ message: "Phase sent to the Project Lead and Technical Lead for review.", phase });
  } catch (error) {
    console.error("Create Team Lead phase:", error);
    res.status(500).json({ message: "Unable to create phase." });
  }
});

app.post("/api/team-lead/projects/:projectId/phases/:phaseId/checklist-items", requireAuth, async (req, res) => {
  try {
    const user = await teamLeadUserFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "User account not found." });
    const projectId = req.params.projectId;
    const phaseId = Number(req.params.phaseId);
    const memberId = Number(req.body.memberId);
    const items = Array.isArray(req.body.items) ? req.body.items.map((value) => typeof value === "string" ? value.trim() : "") : [];
    if (!Number.isSafeInteger(phaseId) || phaseId < 1 || !Number.isSafeInteger(memberId) || memberId < 1 || !items.length || items.length > 20 || items.some((value) => !value || value.length > 160)) return res.status(400).json({ message: "Select a member and enter 1–20 checklist titles of up to 160 characters." });
    if (!await legacyProjectRole(user.userId, projectId, "TEAM_LEAD")) return res.status(403).json({ message: "Team Lead assignment required for this project." });
    if (!await legacyProjectRole(memberId, projectId, "TEAM_MEMBER")) return res.status(404).json({ message: "Assigned Team Member not found in this project." });
    const phase = await prisma.projectPhase.findFirst({ where: { phaseId, projectId } });
    if (!phase) return res.status(404).json({ message: "Project phase not found." });
    const created = await prisma.$transaction(async (tx) => {
      const order = await tx.task.aggregate({ where: { phaseId }, _max: { taskOrder: true } });
      const assignments = [];
      for (const [index, title] of items.entries()) {
        const task = await tx.task.create({ data: { title, taskOrder: (order._max.taskOrder || 0) + index + 1, deadline: phase.deadline, phaseId, createdById: user.userId } });
        const individualTask = await tx.individualTask.create({ data: { title, deadline: phase.deadline, taskId: task.taskId, assignedToId: memberId, assignedById: user.userId } });
        const item = await tx.taskChecklistItem.create({ data: { title, itemOrder: 1, individualTaskId: individualTask.individualTaskId, createdById: user.userId } });
        assignments.push({ taskId: task.taskId, individualTaskId: individualTask.individualTaskId, checklistItemId: item.itemId });
      }
      return assignments;
    });
    res.status(201).json({ assignments: created });
  } catch (error) {
    console.error("Create Team Lead checklist work:", error);
    res.status(500).json({ message: "Unable to save checklist work." });
  }
});

app.post("/api/team-lead/projects/:projectId/tasks", requireAuth, async (req, res) => {
  try {
    const user = await teamLeadUserFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "User account not found." });
    const projectId = req.params.projectId;
    const phaseId = Number(req.body.phaseId);
    const memberIds = [...new Set(Array.isArray(req.body.memberIds) ? req.body.memberIds.map(Number) : [])];
    const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
    const description = typeof req.body.description === "string" ? req.body.description.trim() : "";
    const deadline = req.body.deadline ? new Date(`${req.body.deadline}T00:00:00.000Z`) : null;
    const priority = typeof req.body.priority === "string" ? req.body.priority.toUpperCase() : "MEDIUM";
    const parentTaskId = req.body.parentTaskId == null ? null : Number(req.body.parentTaskId);
    if (parentTaskId !== null && (!Number.isSafeInteger(parentTaskId) || parentTaskId < 1)) return res.status(400).json({ message: "Invalid source task." });
    if (!Number.isSafeInteger(phaseId) || phaseId < 1 || !title || title.length > 160 || description.length > 2000 || !deadline || Number.isNaN(deadline.getTime()) || !["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority) || !memberIds.length || memberIds.length > 30 || memberIds.some((id) => !Number.isSafeInteger(id) || id < 1)) return res.status(400).json({ message: "Enter a phase, task title, deadline, priority, and at least one assigned team member." });
    if (!await legacyProjectRole(user.userId, projectId, "TEAM_LEAD")) return res.status(403).json({ message: "Team Lead access is required for this project." });
    const phase = await prisma.projectPhase.findFirst({ where: { phaseId, projectId } });
    if (!phase) return res.status(404).json({ message: "Project phase not found." });
    const memberRows = await prisma.projectMember.findMany({ where: { projectId, userId: { in: memberIds }, endedAt: null }, include: { teamMember: true } });
    const assignedIds = new Set(memberRows.filter((member) => member.teamMember).map((member) => member.userId));
    if (assignedIds.size !== memberIds.length) return res.status(400).json({ message: "Every selected person must be a Team Member on this project." });
    const sourceTask = parentTaskId === null ? null : await prisma.task.findFirst({
      where: { taskId: parentTaskId, phaseId, phase: { projectId }, individualTasks: { some: { assignedToId: user.userId } } },
    });
    if (parentTaskId !== null && !sourceTask) return res.status(404).json({ message: "The source task is not assigned to you in this project phase." });
    const assignments = await prisma.$transaction(async (tx) => {
      let task = sourceTask;
      if (!task) {
        const order = await tx.task.aggregate({ where: { phaseId }, _max: { taskOrder: true } });
        task = await tx.task.create({ data: { title, description: description || null, taskOrder: (order._max.taskOrder || 0) + 1, deadline, priority, phaseId, createdById: user.userId } });
      }
      const individualTasks = [];
      for (const memberId of memberIds) {
        const individualTask = await tx.individualTask.create({ data: { title, description: description || null, deadline, priority, taskId: task.taskId, assignedToId: memberId, assignedById: user.userId } });
        const item = await tx.taskChecklistItem.create({ data: { title, itemOrder: 1, individualTaskId: individualTask.individualTaskId, createdById: user.userId } });
        await tx.notification.create({ data: { type: "TASK", message: `A task was assigned to you: ${title}`, recipientId: memberId, projectId } });
        individualTasks.push({ individualTaskId: individualTask.individualTaskId, checklistItemId: item.itemId, assignedToId: memberId });
      }
      return { taskId: task.taskId, individualTasks };
    });
    res.status(201).json({ message: "Task assigned to the selected Team Members.", ...assignments });
  } catch (error) {
    console.error("Assign Team Lead task:", error);
    res.status(500).json({ message: "Unable to assign task." });
  }
});

app.post("/api/team-member/individual-tasks/:individualTaskId/submissions", requireAuth, async (req, res) => {
  try {
    const user = await teamLeadUserFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "User account not found." });
    const individualTaskId = Number(req.params.individualTaskId);
    const description = typeof req.body.description === "string" ? req.body.description.trim() : "";
    const files = Array.isArray(req.body.files) ? req.body.files : [];
    if (!Number.isSafeInteger(individualTaskId) || individualTaskId < 1 || description.length > 5000 || (!description && !files.length) || files.length > 20 || files.some((file) => !file || typeof file.fileName !== "string" || !file.fileName.trim() || typeof file.fileUrl !== "string" || !file.fileUrl.trim() || typeof file.fileType !== "string" || !Number.isSafeInteger(file.fileSize) || file.fileSize < 0)) return res.status(400).json({ message: "Provide work notes or valid proof file references." });
    const work = await prisma.individualTask.findFirst({ where: { individualTaskId, assignedToId: user.userId }, include: { task: { include: { phase: true } } } });
    if (!work || !await legacyProjectRole(user.userId, work.task.phase.projectId, "TEAM_MEMBER")) return res.status(404).json({ message: "Assigned work not found." });
    const submission = await prisma.$transaction(async (tx) => {
      const saved = await tx.submission.create({ data: {
        description: description || null, status: "SUBMITTED", individualTaskId, submittedById: user.userId,
        files: { create: files.map((file) => ({ fileName: file.fileName.trim(), fileUrl: file.fileUrl, fileType: file.fileType, fileSize: file.fileSize })) },
      }, include: { files: true, submittedBy: true } });
      await tx.individualTask.update({ where: { individualTaskId }, data: { status: "SUBMITTED" } });
      await tx.taskChecklistItem.updateMany({ where: { individualTaskId }, data: { isCompleted: true, completedAt: new Date(), updatedById: user.userId } });
      return saved;
    });
    res.status(201).json({ submission });
  } catch (error) {
    console.error("Submit individual work:", error);
    res.status(500).json({ message: "Unable to submit work." });
  }
});

app.patch("/api/team-lead/projects/:projectId/submissions/:submissionId/review", requireAuth, async (req, res) => {
  try {
    const user = await teamLeadUserFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "User account not found." });
    const projectId = req.params.projectId;
    const submissionId = Number(req.params.submissionId);
    const decision = typeof req.body.decision === "string" ? req.body.decision.toUpperCase() : "";
    const feedback = typeof req.body.feedback === "string" ? req.body.feedback.trim() : "";
    if (!Number.isSafeInteger(submissionId) || submissionId < 1 || !["APPROVED", "CHANGES_REQUESTED"].includes(decision) || feedback.length > 5000) return res.status(400).json({ message: "Choose approval or correction and enter feedback under 5,000 characters." });
    if (!await legacyProjectRole(user.userId, projectId, "TEAM_LEAD")) return res.status(403).json({ message: "Team Lead access is required for this project." });
    const submission = await prisma.submission.findFirst({ where: { submissionId, individualTask: { task: { phase: { projectId } } } }, include: { individualTask: { include: { assignedTo: true } } } });
    if (!submission) return res.status(404).json({ message: "Submission not found in this project." });
    const reviewedAt = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.submissionReview.create({ data: { submissionId, reviewerRole: "TEAM_LEAD", reviewerUserId: user.userId, decision, feedback: feedback || null, reviewedAt } });
      await tx.submission.update({ where: { submissionId }, data: { status: decision } });
      await tx.individualTask.update({ where: { individualTaskId: submission.individualTaskId }, data: { status: decision === "APPROVED" ? "COMPLETED" : "IN_PROGRESS", checklistReviewStatus: decision, checklistReviewFeedback: feedback || null, checklistReviewedAt: reviewedAt, checklistReviewedById: user.userId } });
      await tx.taskChecklistItem.updateMany({ where: { individualTaskId: submission.individualTaskId }, data: { isCompleted: decision === "APPROVED", completedAt: decision === "APPROVED" ? reviewedAt : null, updatedById: user.userId } });
      await tx.notification.create({ data: { type: "FEEDBACK", message: decision === "APPROVED" ? `Your submission was approved by ${user.name}.` : `Changes were requested by ${user.name}.${feedback ? ` Feedback: ${feedback}` : ""}`, recipientId: submission.individualTask.assignedToId, projectId } });
    });
    res.json({ message: decision === "APPROVED" ? "Submission approved." : "Correction requested.", submissionId, status: decision, reviewedAt });
  } catch (error) {
    console.error("Review Team Lead submission:", error);
    res.status(500).json({ message: "Unable to review submission." });
  }
});

app.put("/api/team-lead/projects/:projectId/phases/:phaseId", requireAuth, async (req, res) => {
  try {
    const user = await teamLeadUserFromAuth(req.auth);
    if (!user) return res.status(401).json({ message: "User account not found." });
    const projectId = req.params.projectId;
    if (!await legacyProjectRole(user.userId, projectId, "TEAM_LEAD")) return res.status(403).json({ message: "Team Lead access is required for this project." });
    const phaseId = Number(req.params.phaseId);
    const phaseName = typeof req.body.phaseName === "string" ? req.body.phaseName.trim() : "";
    const deadline = req.body.deadline ? new Date(`${req.body.deadline}T00:00:00.000Z`) : null;
    if (!Number.isSafeInteger(phaseId) || phaseId < 1 || !phaseName || phaseName.length > 120 || !deadline || Number.isNaN(deadline.getTime())) return res.status(400).json({ message: "Enter a phase name and valid deadline." });
    const phase = await prisma.projectPhase.findFirst({ where: { phaseId, projectId }, include: { project: { include: { memberships: { where: { endedAt: null }, include: { techLead: true } } } } } });
    if (!phase) return res.status(404).json({ message: "Project phase not found." });
    if (phase.status !== "CHANGES_REQUESTED") return res.status(409).json({ message: "Only a phase returned for changes can be resubmitted." });
    const technicalLeadIds = [...new Set(phase.project.memberships.filter((membership) => membership.techLead).map((membership) => membership.userId))];
    const updated = await prisma.$transaction(async (tx) => {
      const revised = await tx.projectPhase.update({ where: { phaseId }, data: { phaseName, deadline, status: "PENDING_REVIEW", version: { increment: 1 }, updatedById: user.userId } });
      await tx.phaseReview.create({ data: { phaseId, phaseVersion: revised.version, reviewerRole: "PL", reviewerPLId: phase.project.projectLeadAccountId } });
      for (const reviewerUserId of technicalLeadIds) await tx.phaseReview.create({ data: { phaseId, phaseVersion: revised.version, reviewerRole: "TECH_LEAD", reviewerUserId } });
      return revised;
    });
    await prisma.notification.create({ data: { type: "PHASE", message: `${user.name} resubmitted phase ${updated.phaseOrder}: ${updated.phaseName} for review.`, recipientPLId: phase.project.projectLeadAccountId, projectId } });
    await Promise.all(technicalLeadIds.map((recipientId) => prisma.notification.create({ data: { type: "PHASE", message: `Revised phase ${updated.phaseOrder}: ${updated.phaseName} is ready for your technical review.`, recipientId, projectId } })));
    res.json({ message: "Revised phase sent for review.", phase: updated });
  } catch (error) {
    console.error("Revise Team Lead phase:", error);
    res.status(500).json({ message: "Unable to resubmit phase." });
  }
});
registerTeamMemberRoutes({
  app,
  prisma,
  requireAuth,
  userFromAuth,
});

app.use((error, _req, res, _next) => {
  console.error("Unhandled API error:", error);
  res.status(500).json({ message: "Internal server error" });
});

const server = app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  await pool.end();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
