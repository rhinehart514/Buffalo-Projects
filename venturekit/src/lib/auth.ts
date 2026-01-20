import { db } from "./db";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import type { User, UserRole } from "@/types";

const SALT_ROUNDS = 12;

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarUrl?: string;
}

export interface SignUpData {
  email: string;
  password: string;
  name: string;
  role?: UserRole;
  department?: string;
}

export interface SignInData {
  email: string;
  password: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hashedPassword: string,
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

export async function createUser(data: SignUpData): Promise<AuthUser> {
  const existingUser = await db.user.findUnique({
    where: { email: data.email.toLowerCase() },
  });

  if (existingUser) {
    throw new Error("User with this email already exists");
  }

  const passwordHash = await hashPassword(data.password);

  const user = await db.user.create({
    data: {
      id: uuidv4(),
      email: data.email.toLowerCase(),
      passwordHash,
      name: data.name,
      role: data.role || "student",
      department: data.department,
    },
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    avatarUrl: user.avatarUrl ?? undefined,
  };
}

export async function authenticateUser(
  data: SignInData,
): Promise<AuthUser | null> {
  const user = await db.user.findUnique({
    where: { email: data.email.toLowerCase() },
  });

  if (!user) {
    return null;
  }

  const isValid = await verifyPassword(data.password, user.passwordHash);

  if (!isValid) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    avatarUrl: user.avatarUrl ?? undefined,
  };
}

export async function getUserById(id: string): Promise<AuthUser | null> {
  const user = await db.user.findUnique({
    where: { id },
  });

  if (!user) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    avatarUrl: user.avatarUrl ?? undefined,
  };
}

export async function updateUserProfile(
  id: string,
  data: Partial<Pick<User, "name" | "avatarUrl" | "bio" | "department">>,
): Promise<AuthUser> {
  const user = await db.user.update({
    where: { id },
    data,
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    avatarUrl: user.avatarUrl ?? undefined,
  };
}

export function isProfessor(user: AuthUser): boolean {
  return user.role === "professor" || user.role === "admin";
}

export function isStudent(user: AuthUser): boolean {
  return user.role === "student";
}

export function isAdmin(user: AuthUser): boolean {
  return user.role === "admin";
}
