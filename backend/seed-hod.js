import "dotenv/config";
import bcrypt from "bcrypt";
import pg from "pg";
import { PrismaClient } from "./generated/prisma/index.js";
import { PrismaPg } from "@prisma/adapter-pg";

const email = process.env.HOD_EMAIL?.trim().toLowerCase();
const password = process.env.HOD_PASSWORD;
const name = process.env.HOD_NAME?.trim();
const departmentName = process.env.HOD_DEPARTMENT?.trim();

if (!email || !password || !name || !departmentName) {
  console.error("Set HOD_EMAIL, HOD_PASSWORD, HOD_NAME, and HOD_DEPARTMENT in backend/.env.");
  process.exit(1);
}
if (password.length < 8) {
  console.error("HOD_PASSWORD must contain at least 8 characters.");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

try {
  const existingUser = await prisma.user.findUnique({
    where: { email },
    include: { department: true, hodAppointment: true },
  });
  if (existingUser && !existingUser.hodAppointment) {
    throw new Error("That email already belongs to a non-HOD account. No user records were changed.");
  }

  let department = await prisma.department.findFirst({
    where: { name: { equals: departmentName, mode: "insensitive" } },
  });
  if (!department) {
    if (existingUser) {
      throw new Error("The existing HOD account belongs to a different department. No records were changed.");
    }
    department = await prisma.department.create({ data: { name: departmentName } });
  }

  if (existingUser && existingUser.departmentId !== department.departmentId) {
    throw new Error("That email belongs to a user in another department. Choose the correct HOD account or department.");
  }

  const existingHodForDepartment = await prisma.hOD.findUnique({
    where: { departmentId: department.departmentId },
  });
  if (existingHodForDepartment && existingHodForDepartment.userId !== existingUser?.userId) {
    throw new Error("This department already has a different HOD linked. No records were changed.");
  }
  const existingHodForUser = existingUser?.hodAppointment ?? null;
  if (existingHodForUser && existingHodForUser.departmentId !== department.departmentId) {
    throw new Error("This user is already linked as HOD to another department. No HOD link was changed.");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = existingUser
    ? await prisma.user.update({
        where: { userId: existingUser.userId },
        data: { name, passwordHash },
      })
    : await prisma.user.create({
        data: { name, email, passwordHash, departmentId: department.departmentId },
      });

  if (!existingHodForUser) {
    await prisma.hOD.create({ data: { userId: user.userId, departmentId: department.departmentId } });
  }

  console.log(`HOD account is ready for ${department.name} (${email}).`);
} catch (error) {
  console.error("Could not create the HOD account:", error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
  await pool.end();
}
