import { useParams } from "wouter";
import type { Certificate } from "@workspace/api-client-react";
import { useVerifyCertificate } from "@workspace/api-client-react";
import { GraduationCap, CheckCircle2, XCircle, ShieldAlert } from "lucide-react";

export default function Verify() {
  const params = useParams<{ certificateCode: string }>();
  const code = params.certificateCode ?? "";
  const { data: certificate, isLoading, isError } = useVerifyCertificate<Certificate>(code, {
    query: { enabled: Boolean(code) },
  } as Parameters<typeof useVerifyCertificate<Certificate>>[1]);

  const isRevoked = certificate?.status === "revoked";
  const isValid = !!certificate && !isRevoked;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-primary px-4 py-12 text-primary-foreground">
      <div className="mb-8 flex items-center gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-secondary text-primary">
          <GraduationCap className="h-6 w-6" strokeWidth={2.5} />
        </div>
        <span className="text-lg font-semibold tracking-tight">Learnify AI</span>
      </div>

      <div className="w-full max-w-md rounded-xl border border-white/10 bg-card p-8 text-card-foreground shadow-2xl">
        {isLoading ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <div className="h-12 w-12 animate-pulse rounded-full bg-muted" />
            <p className="text-sm text-muted-foreground">Verifying certificate…</p>
          </div>
        ) : isError || !certificate ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <XCircle className="h-9 w-9" />
            </div>
            <h1 className="text-xl font-semibold text-foreground">Certificate not found</h1>
            <p className="text-sm text-muted-foreground">
              We couldn't find a certificate with code <span className="font-mono">{code}</span>. Double-check the link and
              try again.
            </p>
          </div>
        ) : (
          <div className="text-center">
            <div
              className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full ${
                isValid ? "bg-secondary/15 text-secondary" : "bg-destructive/10 text-destructive"
              }`}
            >
              {isValid ? <CheckCircle2 className="h-9 w-9" /> : <ShieldAlert className="h-9 w-9" />}
            </div>
            <h1 className="text-xl font-semibold text-foreground">
              {isValid ? "Certificate Verified" : "Certificate Revoked"}
            </h1>
            <p className="mt-1 mb-6 text-sm text-muted-foreground">
              {isValid
                ? "This is a valid certificate issued by Learnify AI."
                : "This certificate has been revoked and is no longer valid."}
            </p>

            <div className="space-y-3 rounded-lg border border-card-border bg-muted/40 p-4 text-left">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Student</p>
                <p className="font-medium text-foreground">{certificate.studentName}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Course</p>
                <p className="font-medium text-foreground">{certificate.courseName}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Completed</p>
                  <p className="text-sm font-medium text-foreground">{certificate.completionDate}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Issued</p>
                  <p className="text-sm font-medium text-foreground">
                    {new Date(certificate.issueDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Certificate code</p>
                <p className="font-mono text-sm font-medium text-foreground">{certificate.certificateCode}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <p className="mt-8 text-xs text-primary-foreground/50">Verified through Learnify Design Studio</p>
    </div>
  );
}
