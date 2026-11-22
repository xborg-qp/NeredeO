// Sade: Testler için başlangıç verisi üretir.
// Teknik: Alan, durum, kullanıcı ve örnek kayıtları DATABASE_URL üzerinden yazar; scrypt hash ve erişim kodları üretir.
/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const DEMO = process.argv.includes("--demo");

const statuses = [
  { key: "calisiyor", label: "Çalışıyor" },
  { key: "arizali", label: "Arızalı" },
  { key: "kayip", label: "Kayıp" },
  { key: "bakimda", label: "Bakımda" },
];

const demoAreas = [
  "Robotik Atölyesi",
  "Elektronik Atölyesi",
  "Yazılım Atölyesi",
  "Mekanik Atölyesi",
  "3D Yazıcı Alanı",
  "Ahşap Atölyesi",
  "Sensör ve Devre Alanı",
  "Proje Çalışma Alanı",
  "Depo Alanı",
  "Deneyim Alanı",
];

async function findOrCreateDevice(name, data) {
  const existing = await prisma.device.findFirst({ where: { name, deviceType: data.deviceType } });
  if (existing) return existing;
  return prisma.device.create({ data: { name, ...data } });
}

async function findOrCreateConsumable(name, data) {
  const existing = await prisma.consumable.findFirst({ where: { name } });
  if (existing) return existing;
  return prisma.consumable.create({ data: { name, ...data } });
}

// Demo erişim kodları sabittir; gerçek hesaplar user.service.generateAccessCode() ile üretilir.
async function findOrCreateUser(role, displayName, accessCode, avatarColor) {
  const existing = await prisma.user.findFirst({ where: { accessCode } });
  if (existing) return existing;
  return prisma.user.create({ data: { role, displayName, accessCode, avatarColor, isActive: true } });
}

async function seedDemo() {
  for (const name of demoAreas) {
    await prisma.area.upsert({ where: { name }, update: {}, create: { name } });
  }

  const fdmArea = await prisma.area.findFirstOrThrow({ where: { name: "3D Yazıcı Alanı" } });
  const electronicsArea = await prisma.area.findFirstOrThrow({ where: { name: "Elektronik Atölyesi" } });

  const fdm = await findOrCreateDevice("3D Yazıcı - FDM", {
    deviceType: "PRINTER_3D_FDM",
    brand: "Prusa",
    model: "MK4",
    areaId: fdmArea.id,
    operationalStatus: "ACTIVE",
    capabilities: "PLA, PETG",
    specifications: "0.4 mm nozzle, 220x220x250 mm",
  });
  const resin = await findOrCreateDevice("3D Yazıcı - Reçine", {
    deviceType: "PRINTER_3D_RESIN",
    brand: "Anycubic",
    model: "Photon Mono 4",
    areaId: fdmArea.id,
    operationalStatus: "ACTIVE",
    capabilities: "Reçine",
    specifications: "LCD, 218x123x230 mm",
  });
  const laser = await findOrCreateDevice("Lazer Yazıcı", {
    deviceType: "PRINTER_2D",
    brand: "HP",
    model: "LaserJet Pro",
    areaId: electronicsArea.id,
    operationalStatus: "ACTIVE",
    capabilities: "A4 siyah-beyaz baskı",
  });

  for (const [device, materialTag] of [
    [fdm, "PLA"],
    [fdm, "PETG"],
    [resin, "RESIN"],
  ]) {
    await prisma.deviceSupportedMaterial.upsert({
      where: { deviceId_materialTag: { deviceId: device.id, materialTag } },
      update: {},
      create: { deviceId: device.id, materialTag },
    });
  }

  const filamentData = (materialTag, color, stockQty) => ({
    consumableType: "FILAMENT",
    name: `${materialTag} Filament`,
    unit: "RULO",
    materialTag,
    color,
    brand: "Generic",
    stockQty,
  });
  await findOrCreateConsumable("PLA Filament", filamentData("PLA", "Mavi", 6));
  await findOrCreateConsumable("PETG Filament", filamentData("PETG", "Siyah", 4));
  await findOrCreateConsumable("ABS Filament", filamentData("ABS", "Kırmızı", 3));
  await findOrCreateConsumable("Lehim Teli", {
    consumableType: "GENERAL",
    unit: "METRE",
    materialTag: null,
    stockQty: 25,
    notes: "Elektronik atölyesi genel sarfı",
  });
  const toner = await findOrCreateConsumable("Toner", {
    consumableType: "TONER",
    unit: "ADET",
    stockQty: 2,
    brand: "HP",
    model: "85A",
  });

  await prisma.deviceConsumable.upsert({
    where: { deviceId_consumableId: { deviceId: laser.id, consumableId: toner.id } },
    update: {},
    create: { deviceId: laser.id, consumableId: toner.id, note: "Doğrudan uyumlu toner" },
  });

  const existingIssue = await prisma.deviceIssue.findFirst({ where: { deviceId: fdm.id, title: "Nozzle tıkanıklığı" } });
  if (!existingIssue) {
    await prisma.deviceIssue.create({
      data: {
        deviceId: fdm.id,
        title: "Nozzle tıkanıklığı",
        description: "Uzun baskı sonrası filament akışı durdu; nozzle temizliği gerekiyor.",
        status: "OPEN",
      },
    });
  }

  await findOrCreateUser("ADMIN", "Demo Yönetici", "NRD-DEMO-ADM1", "#8B5CF6");
  await findOrCreateUser("USER", "Demo Kullanıcı", "NRD-DEMO-USER1", "#10B981");

  console.log(`Demo seed tamamlandı: ${demoAreas.length} alan, 3 cihaz, 5 sarf, 1 arıza, 2 erişim kodu (idempotent).`);
}

async function main() {
  for (const status of statuses) {
    await prisma.status.upsert({
      where: { key: status.key },
      update: { label: status.label },
      create: status,
    });
  }

  if (DEMO) await seedDemo();
  else console.log(`Seed tamamlandı: ${statuses.length} durum. Alan/cihaz eklemek için --demo kullanın.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
