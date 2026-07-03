import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  useListCertificates,
  useListProjects,
  useDeleteCertificate,
  getListCertificatesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, GraduationCap, Search, ExternalLink, ShieldOff, FileStack } from "lucide-react";

export default function Certificates() {
  const queryClient = useQueryClient();
  const { data: certificates, isLoading } = useListCertificates();
  const { data: projects } = useListProjects();
  const deleteCertificate = useDeleteCertificate();

  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [revokeId, setRevokeId] = useState<number | null>(null);

  const projectNameById = useMemo(() => {
    const map = new Map<number, string>();
    projects?.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [projects]);

  const filtered = useMemo(() => {
    return (certificates ?? []).filter((cert) => {
      const matchesSearch =
        !search ||
        cert.studentName.toLowerCase().includes(search.toLowerCase()) ||
        cert.courseName.toLowerCase().includes(search.toLowerCase()) ||
        cert.certificateCode.toLowerCase().includes(search.toLowerCase());
      const matchesProject = projectFilter === "all" || String(cert.projectId) === projectFilter;
      return matchesSearch && matchesProject;
    });
  }, [certificates, search, projectFilter]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-8 py-5">
          <Link href="/">
            <Button size="icon" variant="ghost" className="text-primary-foreground hover:bg-white/10">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <GraduationCap className="h-5 w-5 text-secondary" />
          <div>
            <p className="text-sm text-primary-foreground/60">Learnify Design Studio</p>
            <p className="font-semibold">All Certificates</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-8 py-10">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="relative max-w-xs flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, course, or code"
              className="pl-9"
            />
          </div>
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="All projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {projects?.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-md" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-card-border py-20 text-center">
            <FileStack className="h-8 w-8 text-muted-foreground" />
            <p className="font-medium text-foreground">No certificates found</p>
            <p className="text-sm text-muted-foreground">Issue certificates from a project's editor to see them here.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-card-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((cert) => (
                  <TableRow key={cert.id}>
                    <TableCell className="font-medium">{cert.studentName}</TableCell>
                    <TableCell>{cert.courseName}</TableCell>
                    <TableCell className="text-muted-foreground">{projectNameById.get(cert.projectId) ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{cert.certificateCode}</TableCell>
                    <TableCell className="text-muted-foreground">{new Date(cert.issueDate).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Badge variant={cert.status === "issued" ? "secondary" : "destructive"} className="capitalize">
                        {cert.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <a
                        href={cert.verificationUrl.replace(/^https?:\/\/[^/]+/, "")}
                        target="_blank"
                        rel="noreferrer"
                        className="mr-1 inline-flex"
                      >
                        <Button size="icon" variant="ghost" title="View verification page">
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </a>
                      {cert.status === "issued" && (
                        <Button size="icon" variant="ghost" title="Revoke" onClick={() => setRevokeId(cert.id)}>
                          <ShieldOff className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </main>

      <AlertDialog open={revokeId !== null} onOpenChange={(open) => !open && setRevokeId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke this certificate?</AlertDialogTitle>
            <AlertDialogDescription>
              The certificate's verification page will show it as revoked and no longer valid.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (revokeId !== null) {
                  deleteCertificate.mutate(
                    { id: revokeId },
                    {
                      onSuccess: () => {
                        queryClient.invalidateQueries({ queryKey: getListCertificatesQueryKey() });
                      },
                    },
                  );
                  setRevokeId(null);
                }
              }}
            >
              Revoke
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
