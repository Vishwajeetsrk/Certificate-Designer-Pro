import { useRef, useState } from "react";
import { Link, useParams } from "wouter";
import Papa from "papaparse";
import type { Project } from "@workspace/api-client-react";
import {
  useGetProject,
  useIssueCertificate,
  useIssueBulkCertificates,
  getListCertificatesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { CertificateStage, CertificateStageHandle, downloadDataUrl, downloadBytes } from "@/components/certificate-stage";
import { parseCanvasData, SAMPLE_VARIABLE_VALUES } from "@/lib/canvas-types";
import {
  ArrowLeft,
  GraduationCap,
  UploadCloud,
  ShieldCheck,
  Copy,
  Download,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";

interface CsvRow {
  studentName: string;
  courseName: string;
  completionDate: string;
}

interface IssuedCertificate {
  id: number;
  certificateCode: string;
  studentName: string;
  courseName: string;
  completionDate: string;
  verificationUrl: string;
  status: string;
}

export default function Issue() {
  const params = useParams<{ projectId: string }>();
  const projectId = Number(params.projectId);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: project, isLoading } = useGetProject<Project>(projectId, {
    query: { enabled: Boolean(projectId) },
  } as Parameters<typeof useGetProject<Project>>[1]);
  const issueCertificate = useIssueCertificate();
  const issueBulk = useIssueBulkCertificates();

  const [singleForm, setSingleForm] = useState({ studentName: "", courseName: "", completionDate: "" });
  const [singleResult, setSingleResult] = useState<IssuedCertificate | null>(null);
  const [csvRows, setCsvRows] = useState<CsvRow[]>([]);
  const [csvFileName, setCsvFileName] = useState("");
  const [bulkResults, setBulkResults] = useState<IssuedCertificate[] | null>(null);
  const [activeExportCert, setActiveExportCert] = useState<{ cert: IssuedCertificate; format: "png" | "pdf" } | null>(null);

  const exportStageRef = useRef<CertificateStageHandle>(null);

  const invalidateCertificates = () => {
    queryClient.invalidateQueries({ queryKey: getListCertificatesQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListCertificatesQueryKey({ projectId }) });
  };

  const handleSingleSubmit = () => {
    if (!singleForm.studentName || !singleForm.courseName || !singleForm.completionDate) {
      toast({ title: "Please fill in all fields", variant: "destructive" });
      return;
    }
    issueCertificate.mutate(
      { data: { projectId, ...singleForm } },
      {
        onSuccess: (cert) => {
          setSingleResult(cert);
          invalidateCertificates();
        },
        onError: () => toast({ title: "Failed to issue certificate", variant: "destructive" }),
      },
    );
  };

  const handleCsvUpload = (file: File) => {
    setCsvFileName(file.name);
    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data
          .map((r) => ({
            studentName: (r.studentName ?? "").toString().trim(),
            courseName: (r.courseName ?? "").toString().trim(),
            completionDate: (r.completionDate ?? "").toString().trim(),
          }))
          .filter((r) => r.studentName && r.courseName && r.completionDate);
        setCsvRows(rows);
        setBulkResults(null);
      },
    });
  };

  const handleBulkSubmit = () => {
    if (csvRows.length === 0) return;
    issueBulk.mutate(
      { data: { projectId, rows: csvRows } },
      {
        onSuccess: (certs) => {
          setBulkResults(certs);
          invalidateCertificates();
        },
        onError: () => toast({ title: "Failed to issue certificates", variant: "destructive" }),
      },
    );
  };

  const runExport = async (cert: IssuedCertificate, format: "png" | "pdf") => {
    setActiveExportCert({ cert, format });
    await new Promise((resolve) => setTimeout(resolve, 80));
    if (format === "png") {
      const url = exportStageRef.current?.exportPng();
      if (url) downloadDataUrl(url, `${cert.studentName.replace(/\s+/g, "-")}-${cert.certificateCode}.png`);
    } else {
      const bytes = await exportStageRef.current?.exportPdf();
      if (bytes) downloadBytes(bytes, `${cert.studentName.replace(/\s+/g, "-")}-${cert.certificateCode}.pdf`, "application/pdf");
    }
    setActiveExportCert(null);
  };

  const copyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    toast({ title: "Verification link copied" });
  };

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center bg-background text-muted-foreground">Loading…</div>;
  }

  const activeExportValues = activeExportCert
    ? {
        student_name: activeExportCert.cert.studentName,
        course_name: activeExportCert.cert.courseName,
        certificate_id: activeExportCert.cert.certificateCode,
        issue_date: new Date().toLocaleDateString(),
        completion_date: activeExportCert.cert.completionDate,
        verification_link: activeExportCert.cert.verificationUrl,
      }
    : SAMPLE_VARIABLE_VALUES;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-8 py-5">
          <Link href={`/editor/${projectId}`}>
            <Button size="icon" variant="ghost" className="text-primary-foreground hover:bg-white/10">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <GraduationCap className="h-5 w-5 text-secondary" />
          <div>
            <p className="text-sm text-primary-foreground/60">Issue certificates</p>
            <p className="font-semibold">{project?.name}</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-8 py-10">
        <Tabs defaultValue="single">
          <TabsList className="mb-6">
            <TabsTrigger value="single">Single certificate</TabsTrigger>
            <TabsTrigger value="bulk">Bulk (CSV)</TabsTrigger>
          </TabsList>

          <TabsContent value="single">
            {!singleResult ? (
              <Card className="max-w-lg border-card-border p-6">
                <h2 className="mb-1 text-lg font-semibold text-foreground">Student details</h2>
                <p className="mb-5 text-sm text-muted-foreground">Fill in the details to generate one certificate.</p>
                <div className="space-y-4">
                  <div>
                    <Label>Student name</Label>
                    <Input
                      value={singleForm.studentName}
                      onChange={(e) => setSingleForm((f) => ({ ...f, studentName: e.target.value }))}
                      placeholder="Jordan Lee"
                    />
                  </div>
                  <div>
                    <Label>Course name</Label>
                    <Input
                      value={singleForm.courseName}
                      onChange={(e) => setSingleForm((f) => ({ ...f, courseName: e.target.value }))}
                      placeholder="Advanced Data Science"
                    />
                  </div>
                  <div>
                    <Label>Completion date</Label>
                    <Input
                      type="date"
                      value={singleForm.completionDate}
                      onChange={(e) => setSingleForm((f) => ({ ...f, completionDate: e.target.value }))}
                    />
                  </div>
                  <Button className="w-full" onClick={handleSingleSubmit} disabled={issueCertificate.isPending}>
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Issue certificate
                  </Button>
                </div>
              </Card>
            ) : (
              <Card className="max-w-lg border-card-border p-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary/20 text-secondary">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Certificate issued</p>
                    <p className="text-sm text-muted-foreground">{singleResult.studentName}</p>
                  </div>
                </div>
                <div className="mb-5 rounded-md border border-card-border bg-muted/40 p-4 text-sm">
                  <p className="text-muted-foreground">Certificate code</p>
                  <p className="mb-3 font-mono font-medium text-foreground">{singleResult.certificateCode}</p>
                  <p className="text-muted-foreground">Verification link</p>
                  <div className="flex items-center gap-2">
                    <a
                      href={singleResult.verificationUrl.replace(/^https?:\/\/[^/]+/, "")}
                      className="truncate font-medium text-primary underline"
                    >
                      {singleResult.verificationUrl}
                    </a>
                    <button onClick={() => copyLink(singleResult.verificationUrl)}>
                      <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => runExport(singleResult, "png")}>
                    <Download className="mr-2 h-4 w-4" />
                    PNG
                  </Button>
                  <Button variant="outline" className="flex-1" onClick={() => runExport(singleResult, "pdf")}>
                    <Download className="mr-2 h-4 w-4" />
                    PDF
                  </Button>
                  <a href={singleResult.verificationUrl.replace(/^https?:\/\/[^/]+/, "")} target="_blank" rel="noreferrer">
                    <Button variant="ghost" size="icon">
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </a>
                </div>
                <Button
                  variant="link"
                  className="mt-3 px-0"
                  onClick={() => {
                    setSingleResult(null);
                    setSingleForm({ studentName: "", courseName: "", completionDate: "" });
                  }}
                >
                  Issue another
                </Button>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="bulk">
            <Card className="border-card-border p-6">
              <h2 className="mb-1 text-lg font-semibold text-foreground">Bulk issue via CSV</h2>
              <p className="mb-5 text-sm text-muted-foreground">
                Columns required: <code className="rounded bg-muted px-1">studentName</code>,{" "}
                <code className="rounded bg-muted px-1">courseName</code>,{" "}
                <code className="rounded bg-muted px-1">completionDate</code>
              </p>

              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-card-border bg-muted/30 px-6 py-10 text-center transition hover:bg-muted/50">
                <UploadCloud className="h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">{csvFileName || "Click to upload a CSV file"}</p>
                <p className="text-xs text-muted-foreground">{csvRows.length > 0 ? `${csvRows.length} rows parsed` : "No file selected"}</p>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleCsvUpload(file);
                    e.target.value = "";
                  }}
                />
              </label>

              {csvRows.length > 0 && !bulkResults && (
                <div className="mt-6">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Course</TableHead>
                        <TableHead>Completion date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {csvRows.map((row, i) => (
                        <TableRow key={i}>
                          <TableCell>{row.studentName}</TableCell>
                          <TableCell>{row.courseName}</TableCell>
                          <TableCell>{row.completionDate}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <Button className="mt-4" onClick={handleBulkSubmit} disabled={issueBulk.isPending}>
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Issue {csvRows.length} certificates
                  </Button>
                </div>
              )}

              {bulkResults && (
                <div className="mt-6">
                  <p className="mb-3 text-sm font-medium text-foreground">{bulkResults.length} certificates issued</p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Code</TableHead>
                        <TableHead>Verify</TableHead>
                        <TableHead className="text-right">Export</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bulkResults.map((cert) => (
                        <TableRow key={cert.id}>
                          <TableCell>{cert.studentName}</TableCell>
                          <TableCell className="font-mono text-xs">{cert.certificateCode}</TableCell>
                          <TableCell>
                            <a
                              href={cert.verificationUrl.replace(/^https?:\/\/[^/]+/, "")}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary underline"
                            >
                              View
                            </a>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="ghost" onClick={() => runExport(cert, "png")}>
                              PNG
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => runExport(cert, "pdf")}>
                              PDF
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <Button
                    variant="link"
                    className="mt-3 px-0"
                    onClick={() => {
                      setCsvRows([]);
                      setBulkResults(null);
                      setCsvFileName("");
                    }}
                  >
                    Upload another CSV
                  </Button>
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {project && (
        <div className="pointer-events-none fixed -left-[9999px] top-0 opacity-0">
          <CertificateStage ref={exportStageRef} data={parseCanvasData(project.canvasData)} variableValues={activeExportValues} />
        </div>
      )}
    </div>
  );
}
