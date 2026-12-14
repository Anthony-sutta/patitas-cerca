import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";

const seedAdmin = async () => {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) {
    const message = "Configura SEED_ADMIN_EMAIL y una SEED_ADMIN_PASSWORD de al menos 12 caracteres";
    if (process.env.NODE_ENV === "production") {
      console.warn(`${message}; se omite la creación del ADMIN`);
      return null;
    }
    throw new Error(`${message} en backend/.env`);
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true }
  });
  if (existing && existing.role !== "ADMIN") {
    throw new Error("SEED_ADMIN_EMAIL ya pertenece a una cuenta que no es ADMIN");
  }
  if (existing && process.env.NODE_ENV === "production") {
    return existing;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash, status: "ACTIVE" }
    });
  }
  return prisma.user.create({
    data: {
      email,
      passwordHash,
      name: "Administrador",
      phone: "000000000",
      role: "ADMIN"
    }
  });
};

// Datos iniciales: cuenta ADMIN configurable y reportes de demostración.
async function main() {
  const admin = await seedAdmin();

  const total = admin ? await prisma.report.count() : 0;
  if (admin && process.env.NODE_ENV !== "production" && total === 0) {
    await prisma.report.create({
      data: {
        type: "LOST",
        description: "Collar rojo, responde al nombre de Toby",
        eventDate: new Date("2026-11-20"),
        creator: { connect: { id: admin.id } },
        pet: { create: { species: "perro", breed: "Mestizo", color: "marrón", size: "mediano" } },
        location: { create: { latitude: -13.5319, longitude: -71.9675 } }
      }
    });
    await prisma.report.create({
      data: {
        type: "FOUND",
        description: "Encontrado cerca del mercado de San Pedro",
        eventDate: new Date("2026-11-22"),
        creator: { connect: { id: admin.id } },
        pet: { create: { species: "gato", breed: "Siamés", color: "crema", size: "pequeño" } },
        location: { create: { latitude: -13.5226, longitude: -71.9789 } }
      }
    });
  }
  if (admin) {
    console.log("Seed completado");
  } else {
    console.warn("Seed completado sin crear ADMIN");
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
