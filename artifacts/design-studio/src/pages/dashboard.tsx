import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  useListProjects,
  useListTemplates,
  useCreateProject,
  useDeleteProject,
  useDuplicateProject,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { GraduationCap, FileStack, Copy, Trash2, ArrowRight, ShieldCheck, Plus } from "lucide-react";
import { parseCanvasData } from "@/lib/canvas-types";
import { CertificateStage } from "@/components/certificate-stage";
import { formatDistanceToNow } from "date-fns";

function MiniPreview({ canvasData }: { canvasData: string }) {
  const data = parseCanvasData(canvasData);
  const scale = 260 / data.width;
  return (
    <div className="overflow-hidden rounded-md border border-card-border bg-white" style={{ height: 260 * (data.height / data.width) }}>
      <CertificateStage data={data} scale={scale} />
    </div>
  );
}

export default function Dashboard() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { data: projects, isLoading: projectsLoading } = useListProjects();
  const { data: templates, isLoading: templatesLoading } = useListTemplates();
  const createProject = useCreateProject();
  const deleteProject = useDeleteProject();
  const duplicateProject = useDuplicateProject();
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const invalidateProjects = () => {
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
  };

  const handleUseTemplate = (templateId: number, canvasData: string) => {
    createProject.mutate(
      { data: { name: "Untitled Certificate", templateId, canvasData, thumbnailUrl: null } },
      {
        onSuccess: (project) => {
          invalidateProjects();
          navigate(`/editor/${project.id}`);
        },
      },
    );
  };

  const handleBlankProject = () => {
    createProject.mutate(
      {
        data: {
          name: "Untitled Certificate",
          templateId: null,
          canvasData: JSON.stringify({ width: 1200, height: 850, background: "#ffffff", layers: [] }),
          thumbnailUrl: null,
        },
      },
      {
        onSuccess: (project) => {
          invalidateProjects();
          navigate(`/editor/${project.id}`);
        },
      },
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-8 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-secondary text-primary">
              <GraduationCap className="h-6 w-6" strokeWidth={2.5} />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight">Learnify Design Studio</p>
              <p className="text-xs text-primary-foreground/60">Certificate design &amp; issuance</p>
            </div>
          </div>
          <nav className="flex items-center gap-2">
            <Link href="/certificates">
              <Button variant="ghost" className="text-primary-foreground hover:bg-white/10 hover:text-primary-foreground">
                <FileStack className="mr-2 h-4 w-4" />
                All Certificates
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-8 py-10">
        <section className="mb-14">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">Start a new certificate</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Pick a template to open in the editor, fully customizable.
              </p>
            </div>
            <Button variant="outline" onClick={handleBlankProject} disabled={createProject.isPending}>
              <Plus className="mr-2 h-4 w-4" />
              Blank canvas
            </Button>
          </div>

          {templatesLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-64 rounded-lg" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {templates?.map((template) => (
                <Card
                  key={template.id}
                  className="group cursor-pointer overflow-hidden border-card-border p-3 transition hover:-translate-y-0.5 hover:shadow-lg"
                  onClick={() => handleUseTemplate(template.id, template.canvasData)}
                >
                  <MiniPreview canvasData={template.canvasData} />
                  <div className="mt-3 flex items-center justify-between px-1">
                    <div>
                      <p className="text-sm font-medium text-foreground">{template.name}</p>
                      <p className="text-xs capitalize text-muted-foreground">{template.colorTheme}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-secondary" />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">Your projects</h2>
              <p className="mt-1 text-sm text-muted-foreground">Continue editing, duplicate, or issue certificates.</p>
            </div>
          </div>

          {projectsLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-72 rounded-lg" />
              ))}
            </div>
          ) : projects && projects.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => (
                <Card key={project.id} className="overflow-hidden border-card-border p-3">
                  <Link href={`/editor/${project.id}`}>
                    <div className="cursor-pointer">
                      <MiniPreview canvasData={project.canvasData} />
                    </div>
                  </Link>
                  <div className="mt-3 flex items-center justify-between px-1">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{project.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Updated {formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true })}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Duplicate"
                        onClick={() =>
                          duplicateProject.mutate({ id: project.id }, { onSuccess: invalidateProjects })
                        }
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" title="Delete" onClick={() => setConfirmDeleteId(project.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                  <Link href={`/editor/${project.id}/issue`}>
                    <Button variant="secondary" size="sm" className="mt-3 w-full">
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Issue certificates
                    </Button>
                  </Link>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="flex flex-col items-center justify-center gap-2 border-dashed border-card-border py-16 text-center">
              <FileStack className="h-8 w-8 text-muted-foreground" />
              <p className="font-medium text-foreground">No projects yet</p>
              <p className="text-sm text-muted-foreground">Choose a template above to create your first certificate.</p>
            </Card>
          )}
        </section>
      </main>

      <AlertDialog open={confirmDeleteId !== null} onOpenChange={(open) => !open && setConfirmDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this project?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the design project. Certificates already issued from it will not be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (confirmDeleteId !== null) {
                  deleteProject.mutate({ id: confirmDeleteId }, { onSuccess: invalidateProjects });
                  setConfirmDeleteId(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
