import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { hashPassword, verifyPassword } from "../../lib/argon.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../lib/jwt.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

export class AuthError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export type AuthResult = {
  user: { id: string; email: string; name: string };
  business: { id: string; name: string; plan: string; role: string };
  accessToken: string;
  refreshToken: string;
};

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Hash falso: gasta o mesmo tempo quando o email não existe (evita descobrir emails pelo tempo de resposta)
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(randomUUID()));

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "P2002"
  );
}

async function generateTokens(user: { id: string; email: string }) {
  const accessToken = signAccessToken({ sub: user.id, email: user.email });
  const jti = randomUUID();
  const refreshToken = signRefreshToken({ sub: user.id, jti });
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  // Limpa as sessões já expiradas deste utilizador
  await prisma.refreshToken.deleteMany({
    where: { userId: user.id, expiresAt: { lt: new Date() } },
  });
  await prisma.refreshToken.create({
    data: { token: jti, userId: user.id, expiresAt },
  });

  return { accessToken, refreshToken };
}

async function createAccount(input: RegisterInput, passwordHash: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: input.email, name: input.name, passwordHash },
      });

      const business = await tx.business.create({
        data: { name: input.businessName },
      });

      await tx.membership.create({
        data: { userId: user.id, businessId: business.id, role: "OWNER" },
      });

      return { user, business };
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AuthError("EMAIL_TAKEN", "Este email já está registado", 409);
    }
    throw err;
  }
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AuthError("EMAIL_TAKEN", "Este email já está registado", 409);
  }

  const passwordHash = await hashPassword(input.password);
  const { user, business } = await createAccount(input, passwordHash);
  const { accessToken, refreshToken } = await generateTokens(user);

  return {
    user: { id: user.id, email: user.email, name: user.name },
    business: {
      id: business.id,
      name: business.name,
      plan: business.plan,
      role: "OWNER",
    },
    accessToken,
    refreshToken,
  };
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user) {
    await verifyPassword(await getDummyHash(), input.password);
    throw new AuthError("INVALID_CREDENTIALS", "Email ou password incorretos", 401);
  }

  const passwordOk = await verifyPassword(user.passwordHash, input.password);
  if (!passwordOk) {
    throw new AuthError("INVALID_CREDENTIALS", "Email ou password incorretos", 401);
  }

  const membership = await prisma.membership.findFirst({
    where: { userId: user.id },
    include: { business: true },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) {
    throw new AuthError("NO_BUSINESS", "Utilizador sem negócio associado", 500);
  }

  const { accessToken, refreshToken } = await generateTokens(user);

  return {
    user: { id: user.id, email: user.email, name: user.name },
    business: {
      id: membership.business.id,
      name: membership.business.name,
      plan: membership.business.plan,
      role: membership.role,
    },
    accessToken,
    refreshToken,
  };
}

export async function rotateRefreshToken(oldRefreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(oldRefreshToken);
  } catch {
    throw new AuthError("INVALID_TOKEN", "Token inválido ou expirado", 401);
  }

  // Apagar é atómico: só um dos pedidos concorrentes consegue "gastar" este token
  const consumed = await prisma.refreshToken.deleteMany({
    where: {
      token: payload.jti,
      userId: payload.sub,
      expiresAt: { gt: new Date() },
    },
  });

  if (consumed.count !== 1) {
    throw new AuthError("INVALID_TOKEN", "Token já utilizado, expirado ou revogado", 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true },
  });

  if (!user) throw new AuthError("USER_NOT_FOUND", "Utilizador não encontrado", 404);

  return generateTokens(user);
}

export async function revokeRefreshToken(jti: string) {
  await prisma.refreshToken.deleteMany({ where: { token: jti } });
}

export type MeResult = {
  user: { id: string; email: string; name: string };
  memberships: Array<{
    businessId: string;
    businessName: string;
    role: string;
    plan: string;
  }>;
};

export async function me(userId: string): Promise<MeResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      memberships: {
        select: {
          role: true,
          business: { select: { id: true, name: true, plan: true } },
        },
      },
    },
  });

  if (!user) throw new AuthError("USER_NOT_FOUND", "Utilizador não encontrado", 404);

  return {
    user: { id: user.id, email: user.email, name: user.name },
    memberships: user.memberships.map((m) => ({
      businessId: m.business.id,
      businessName: m.business.name,
      role: m.role,
      plan: m.business.plan,
    })),
  };
}