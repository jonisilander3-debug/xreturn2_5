const prisma = require("../lib/prisma");
const env = require("../config/env");

async function listSenderProfiles() {
  return prisma.senderProfile.findMany({
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
}

async function getDefaultSenderProfile() {
  return prisma.senderProfile.findFirst({
    where: { isDefault: true },
    orderBy: { id: "asc" },
  });
}

async function ensureDefaultSenderProfile() {
  if (!env.postmarkServerToken || !env.postmarkFromEmail) {
    return null;
  }

  const existing = await prisma.senderProfile.findFirst({
    where: { fromEmail: env.postmarkFromEmail },
  });

  if (existing) {
    if (!existing.isDefault) {
      await prisma.senderProfile.update({
        where: { id: existing.id },
        data: { isDefault: true },
      });
    }
    return existing;
  }

  await prisma.senderProfile.updateMany({
    data: { isDefault: false },
  });

  return prisma.senderProfile.create({
    data: {
      name: "Primary Sender",
      fromName: env.postmarkFromName || "Campaign Admin",
      fromEmail: env.postmarkFromEmail,
      serverToken: env.postmarkServerToken,
      messageStream: env.postmarkMessageStream || "broadcast",
      isDefault: true,
    },
  });
}

async function createSenderProfile(input) {
  if (input.isDefault) {
    await prisma.senderProfile.updateMany({
      data: { isDefault: false },
    });
  }

  const profile = await prisma.senderProfile.create({
    data: {
      name: input.name,
      fromName: input.fromName,
      fromEmail: input.fromEmail,
      serverToken: input.serverToken,
      messageStream: input.messageStream,
      isDefault: Boolean(input.isDefault),
    },
  });

  if (!input.isDefault) {
    const defaultProfile = await getDefaultSenderProfile();
    if (!defaultProfile) {
      await prisma.senderProfile.update({
        where: { id: profile.id },
        data: { isDefault: true },
      });
      profile.isDefault = true;
    }
  }

  return profile;
}

module.exports = {
  listSenderProfiles,
  getDefaultSenderProfile,
  ensureDefaultSenderProfile,
  createSenderProfile,
};
