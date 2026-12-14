import { prisma } from '../../config/prisma.js';

const roundForPrivacy = (coordinate) => Math.round(coordinate * 100) / 100;

export const findNearby = async ({ latitude, longitude, radiusMeters }) => {
  const [reports, veterinarians] = await Promise.all([
    prisma.$queryRaw`
      SELECT
        r."id",
        r."type",
        r."status",
        r."eventDate",
        r."closeReason",
        r."description",
        p."species",
        p."breed",
        p."color",
        p."size",
        l."latitude",
        l."longitude",
        ST_Distance(
          l."geography",
          ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
        ) AS "distanceMeters"
      FROM "Report" r
      JOIN "Pet" p ON p."id" = r."petId"
      JOIN "Location" l ON l."id" = r."locationId"
      WHERE r."status" <> 'CLOSED'
        AND r."isActive" = TRUE
        AND ST_DWithin(
          l."geography",
          ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
          ${radiusMeters}
        )
      ORDER BY "distanceMeters" ASC
      LIMIT 100
    `,
    prisma.$queryRaw`
      SELECT
        v."id",
        v."businessName",
        v."address",
        v."phone",
        l."latitude",
        l."longitude",
        ST_Distance(
          l."geography",
          ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
        ) AS "distanceMeters"
      FROM "Veterinarian" v
      JOIN "Location" l ON l."id" = v."locationId"
      WHERE v."status" = 'VERIFIED'
        AND ST_DWithin(
          l."geography",
          ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
          ${radiusMeters}
        )
      ORDER BY "distanceMeters" ASC
      LIMIT 100
    `
  ]);

  return {
    reports: reports.map((report) => ({
      id: report.id,
      tipo: report.type === 'LOST' ? 'perdida' : 'encontrada',
      estado: report.status === 'OPEN' ? 'abierto' : 'coincidencia',
      especie: report.species,
      raza: report.breed,
      color: report.color,
      tamano: report.size,
      descripcion: report.description ?? '',
      fecha: report.eventDate.toISOString().slice(0, 10),
      motivo_cierre: report.closeReason,
      latitud: roundForPrivacy(report.latitude),
      longitud: roundForPrivacy(report.longitude),
      distancia_metros: Math.round(Number(report.distanceMeters))
    })),
    veterinarians: veterinarians.map((vet) => ({
      id: vet.id,
      nombre: vet.businessName,
      direccion: vet.address,
      telefono: vet.phone,
      latitud: vet.latitude,
      longitud: vet.longitude,
      distancia_metros: Math.round(Number(vet.distanceMeters))
    }))
  };
};
