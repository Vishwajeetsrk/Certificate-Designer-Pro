import { Router, type IRouter, type Request } from "express";
import { db, certificatesTable, projectsTable } from "@workspace/db";
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  ListCertificatesQueryParams,
  ListCertificatesResponse,
  IssueCertificateBody,
  IssueCertificateResponse,
  IssueBulkCertificatesBody,
  IssueBulkCertificatesResponse,
  DeleteCertificateParams,
  VerifyCertificateParams,
  VerifyCertificateResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function generateCertificateCode(): string {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return `LNFY-${suffix}`;
}

function buildVerificationUrl(req: Request, code: string): string {
  const host = req.get("host");
  return `${req.protocol}://${host}/verify/${code}`;
}

router.get("/certificates", async (req, res): Promise<void> => {
  const query = ListCertificatesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.projectId != null) {
    conditions.push(eq(certificatesTable.projectId, query.data.projectId));
  }

  const rows = await db
    .select()
    .from(certificatesTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(certificatesTable.createdAt));

  res.json(ListCertificatesResponse.parse(rows));
});

router.post("/certificates", async (req, res): Promise<void> => {
  const parsed = IssueCertificateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, parsed.data.projectId));

  if (!project) {
    res.status(400).json({ error: "Project not found" });
    return;
  }

  const code = generateCertificateCode();
  const verificationUrl = buildVerificationUrl(req, code);

  const [certificate] = await db
    .insert(certificatesTable)
    .values({
      certificateCode: code,
      projectId: parsed.data.projectId,
      studentName: parsed.data.studentName,
      courseName: parsed.data.courseName,
      completionDate: parsed.data.completionDate,
      verificationUrl,
      status: "issued",
    })
    .returning();

  res.status(201).json(IssueCertificateResponse.parse(certificate));
});

router.post("/certificates/bulk", async (req, res): Promise<void> => {
  const parsed = IssueBulkCertificatesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, parsed.data.projectId));

  if (!project) {
    res.status(400).json({ error: "Project not found" });
    return;
  }

  if (parsed.data.rows.length === 0) {
    res.status(201).json(IssueBulkCertificatesResponse.parse([]));
    return;
  }

  const values = parsed.data.rows.map((row) => {
    const code = generateCertificateCode();
    return {
      certificateCode: code,
      projectId: parsed.data.projectId,
      studentName: row.studentName,
      courseName: row.courseName,
      completionDate: row.completionDate,
      verificationUrl: buildVerificationUrl(req, code),
      status: "issued",
    };
  });

  const inserted = await db.insert(certificatesTable).values(values).returning();

  res.status(201).json(IssueBulkCertificatesResponse.parse(inserted));
});

router.delete("/certificates/:id", async (req, res): Promise<void> => {
  const params = DeleteCertificateParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [certificate] = await db
    .update(certificatesTable)
    .set({ status: "revoked" })
    .where(eq(certificatesTable.id, params.data.id))
    .returning();

  if (!certificate) {
    res.status(404).json({ error: "Certificate not found" });
    return;
  }

  res.sendStatus(204);
});

router.get("/certificates/verify/:certificateCode", async (req, res): Promise<void> => {
  const params = VerifyCertificateParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [certificate] = await db
    .select()
    .from(certificatesTable)
    .where(eq(certificatesTable.certificateCode, params.data.certificateCode));

  if (!certificate) {
    res.status(404).json({ error: "Certificate not found" });
    return;
  }

  res.json(VerifyCertificateResponse.parse(certificate));
});

export default router;
