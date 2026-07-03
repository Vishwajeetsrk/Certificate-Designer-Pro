import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import type { Project } from "@workspace/api-client-react";
import {
  useGetProject,
  useUpdateProject,
  getGetProjectQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { v4 as uuid } from "uuid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import {
  CanvasData,
  CanvasLayer,
  DYNAMIC_VARIABLES,
  SAMPLE_VARIABLE_VALUES,
  parseCanvasData,
  serializeCanvasData,
} from "@/lib/canvas-types";
import { CertificateStage, CertificateStageHandle, downloadDataUrl, downloadBytes } from "@/components/certificate-stage";
import {
  GraduationCap,
  ArrowLeft,
  Type,
  Square,
  Circle as CircleIcon,
  ImagePlus,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize,
  Download,
  Save,
  Eye,
  EyeOff,
  Trash2,
  ShieldCheck,
} from "lucide-react";

const FONT_OPTIONS = ["Playfair Display", "Georgia", "Inter", "Montserrat", "Times New Roman"];

export default function Editor() {
  const params = useParams<{ projectId: string }>();
  const projectId = Number(params.projectId);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: project, isLoading } = useGetProject<Project>(projectId, {
    query: { enabled: Boolean(projectId) },
  } as Parameters<typeof useGetProject<Project>>[1]);
  const updateProject = useUpdateProject();

  const [name, setName] = useState("");
  const [canvasData, setCanvasData] = useState<CanvasData | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scale, setScale] = useState(0.6);
  const [history, setHistory] = useState<CanvasData[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const stageRef = useRef<CertificateStageHandle>(null);
  const skipHistoryPush = useRef(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (project && !initialized.current) {
      initialized.current = true;
      setName(project.name);
      const parsed = parseCanvasData(project.canvasData);
      setCanvasData(parsed);
      setHistory([parsed]);
      setHistoryIndex(0);
    }
  }, [project]);

  const pushHistory = useCallback(
    (next: CanvasData) => {
      if (skipHistoryPush.current) {
        skipHistoryPush.current = false;
        return;
      }
      setHistory((h) => {
        const trimmed = h.slice(0, historyIndex + 1);
        return [...trimmed, next].slice(-50);
      });
      setHistoryIndex((i) => Math.min(i + 1, 49));
    },
    [historyIndex],
  );

  const updateCanvas = useCallback(
    (updater: (data: CanvasData) => CanvasData) => {
      setCanvasData((current) => {
        if (!current) return current;
        const next = updater(current);
        pushHistory(next);
        return next;
      });
    },
    [pushHistory],
  );

  const undo = () => {
    if (historyIndex <= 0) return;
    skipHistoryPush.current = true;
    const idx = historyIndex - 1;
    setHistoryIndex(idx);
    setCanvasData(history[idx]);
  };

  const redo = () => {
    if (historyIndex >= history.length - 1) return;
    skipHistoryPush.current = true;
    const idx = historyIndex + 1;
    setHistoryIndex(idx);
    setCanvasData(history[idx]);
  };

  const save = useCallback(
    (silent = false) => {
      if (!canvasData) return;
      setSaveState("saving");
      updateProject.mutate(
        { id: projectId, data: { name, canvasData: serializeCanvasData(canvasData) } },
        {
          onSuccess: () => {
            setSaveState("saved");
            queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
            if (!silent) toast({ title: "Saved" });
            setTimeout(() => setSaveState("idle"), 1500);
          },
          onError: () => {
            setSaveState("idle");
            toast({ title: "Save failed", variant: "destructive" });
          },
        },
      );
    },
    [canvasData, name, projectId, updateProject, queryClient, toast],
  );

  useEffect(() => {
    if (!canvasData || !initialized.current) return;
    const timer = setTimeout(() => save(true), 3000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasData, name]);

  const selectedLayer = useMemo(
    () => canvasData?.layers.find((l) => l.id === selectedId) ?? null,
    [canvasData, selectedId],
  );

  const addLayer = (layer: CanvasLayer) => {
    updateCanvas((data) => ({ ...data, layers: [...data.layers, layer] }));
    setSelectedId(layer.id);
  };

  const addText = () => {
    addLayer({
      id: uuid(),
      type: "text",
      x: 100,
      y: 100,
      text: "New text",
      fontFamily: "Inter",
      fontSize: 24,
      fill: "#1a1a1a",
      align: "left",
      width: 300,
    });
  };

  const addRect = () => {
    addLayer({ id: uuid(), type: "rect", x: 100, y: 100, width: 200, height: 100, fill: "#0B1E3D" });
  };

  const addCircle = () => {
    addLayer({ id: uuid(), type: "circle", x: 150, y: 150, radius: 50, fill: "#D4AF37" });
  };

  const addImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const maxDim = 300;
        const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
        addLayer({
          id: uuid(),
          type: "image",
          x: 100,
          y: 100,
          src,
          width: img.width * ratio,
          height: img.height * ratio,
        });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const updateLayerField = (patch: Partial<CanvasLayer>) => {
    if (!selectedLayer) return;
    updateCanvas((data) => ({
      ...data,
      layers: data.layers.map((l) => (l.id === selectedLayer.id ? ({ ...l, ...patch } as CanvasLayer) : l)),
    }));
  };

  const deleteLayer = (id: string) => {
    updateCanvas((data) => ({ ...data, layers: data.layers.filter((l) => l.id !== id) }));
    if (selectedId === id) setSelectedId(null);
  };

  const toggleVisibility = (id: string) => {
    updateCanvas((data) => ({
      ...data,
      layers: data.layers.map((l) => (l.id === id ? { ...l, visible: l.visible === false } : l)),
    }));
  };

  const insertVariable = (key: string) => {
    if (selectedLayer?.type === "text") {
      updateLayerField({ text: `${selectedLayer.text} {{${key}}}` } as Partial<CanvasLayer>);
    } else {
      toast({ title: "Select a text element first" });
    }
  };

  const handleChange = (layer: CanvasLayer) => {
    updateCanvas((data) => ({
      ...data,
      layers: data.layers.map((l) => (l.id === layer.id ? layer : l)),
    }));
  };

  const exportPng = () => {
    const url = stageRef.current?.exportPng();
    if (url) downloadDataUrl(url, `${name || "certificate"}.png`);
  };

  const exportPdf = async () => {
    const bytes = await stageRef.current?.exportPdf();
    if (bytes) downloadBytes(bytes, `${name || "certificate"}.pdf`, "application/pdf");
  };

  if (isLoading || !canvasData) {
    return <div className="flex h-screen items-center justify-center bg-background text-muted-foreground">Loading editor…</div>;
  }

  return (
    <div className="flex h-screen flex-col bg-muted">
      <header className="flex items-center justify-between border-b border-border bg-primary px-4 py-2.5 text-primary-foreground">
        <div className="flex items-center gap-3">
          <Link href="/">
            <Button size="icon" variant="ghost" className="text-primary-foreground hover:bg-white/10">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <GraduationCap className="h-5 w-5 text-secondary" />
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-8 w-56 border-transparent bg-transparent text-sm font-medium text-primary-foreground focus-visible:border-white/30 focus-visible:bg-white/5"
          />
          <span className="text-xs text-primary-foreground/50">
            {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : ""}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="ghost" className="text-primary-foreground hover:bg-white/10" onClick={undo} disabled={historyIndex <= 0}>
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="text-primary-foreground hover:bg-white/10" onClick={redo} disabled={historyIndex >= history.length - 1}>
            <Redo2 className="h-4 w-4" />
          </Button>
          <Separator orientation="vertical" className="mx-1 h-5 bg-white/20" />
          <Button size="sm" variant="secondary" onClick={() => save()}>
            <Save className="mr-2 h-4 w-4" />
            Save
          </Button>
          <Button size="sm" variant="outline" className="border-white/30 bg-transparent text-primary-foreground hover:bg-white/10" onClick={exportPng}>
            <Download className="mr-2 h-4 w-4" />
            PNG
          </Button>
          <Button size="sm" variant="outline" className="border-white/30 bg-transparent text-primary-foreground hover:bg-white/10" onClick={exportPdf}>
            <Download className="mr-2 h-4 w-4" />
            PDF
          </Button>
          <Link href={`/editor/${projectId}/issue`}>
            <Button size="sm" className="bg-secondary text-primary hover:bg-secondary/90">
              <ShieldCheck className="mr-2 h-4 w-4" />
              Issue certificates
            </Button>
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-64 flex-col border-r border-border bg-card">
          <div className="border-b border-border p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Insert</p>
            <div className="grid grid-cols-4 gap-2">
              <Button size="icon" variant="outline" title="Add text" onClick={addText}>
                <Type className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="outline" title="Add rectangle" onClick={addRect}>
                <Square className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="outline" title="Add circle" onClick={addCircle}>
                <CircleIcon className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="outline" title="Add image" asChild>
                <label className="cursor-pointer">
                  <ImagePlus className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) addImage(file);
                      e.target.value = "";
                    }}
                  />
                </label>
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-hidden">
            <p className="px-3 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Layers</p>
            <ScrollArea className="h-[calc(100%-2rem)] px-2 py-2">
              <div className="space-y-1">
                {[...canvasData.layers].reverse().map((layer) => (
                  <div
                    key={layer.id}
                    onClick={() => setSelectedId(layer.id)}
                    className={`flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm ${
                      selectedId === layer.id ? "bg-accent text-accent-foreground" : "hover:bg-accent/50"
                    }`}
                  >
                    <span className="truncate capitalize">
                      {layer.type === "text" ? layer.text.slice(0, 18) || "Text" : layer.type}
                    </span>
                    <div className="flex items-center gap-1">
                      <button onClick={(e) => { e.stopPropagation(); toggleVisibility(layer.id); }}>
                        {layer.visible === false ? (
                          <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                          <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); deleteLayer(layer.id); }}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </button>
                    </div>
                  </div>
                ))}
                {canvasData.layers.length === 0 && (
                  <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                    No elements yet. Use Insert above to add text, shapes or images.
                  </p>
                )}
              </div>
            </ScrollArea>
          </div>
        </aside>

        <main className="relative flex flex-1 flex-col overflow-hidden bg-muted">
          <div className="flex-1 overflow-auto p-10">
            <div className="mx-auto w-fit shadow-2xl">
              <CertificateStage
                ref={stageRef}
                data={canvasData}
                variableValues={SAMPLE_VARIABLE_VALUES}
                scale={scale}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onChange={handleChange}
                interactive
              />
            </div>
          </div>
          <div className="flex items-center justify-center gap-3 border-t border-border bg-card py-2">
            <Button size="icon" variant="ghost" onClick={() => setScale((s) => Math.max(0.25, s - 0.1))}>
              <ZoomOut className="h-4 w-4" />
            </Button>
            <div className="w-40">
              <Slider value={[scale]} min={0.25} max={4} step={0.05} onValueChange={([v]) => setScale(v)} />
            </div>
            <Button size="icon" variant="ghost" onClick={() => setScale((s) => Math.min(4, s + 0.1))}>
              <ZoomIn className="h-4 w-4" />
            </Button>
            <span className="w-12 text-center text-xs text-muted-foreground">{Math.round(scale * 100)}%</span>
            <Button size="icon" variant="ghost" onClick={() => setScale(0.6)}>
              <Maximize className="h-4 w-4" />
            </Button>
          </div>
        </main>

        <aside className="w-72 overflow-y-auto border-l border-border bg-card p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Properties</p>
          {!selectedLayer ? (
            <p className="text-sm text-muted-foreground">Select an element on the canvas to edit its properties.</p>
          ) : (
            <div className="space-y-4">
              {selectedLayer.type === "text" && (
                <>
                  <div>
                    <Label className="text-xs">Content</Label>
                    <Textarea
                      value={selectedLayer.text}
                      onChange={(e) => updateLayerField({ text: e.target.value } as Partial<CanvasLayer>)}
                      rows={3}
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Font</Label>
                    <Select
                      value={selectedLayer.fontFamily}
                      onValueChange={(v) => updateLayerField({ fontFamily: v } as Partial<CanvasLayer>)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FONT_OPTIONS.map((f) => (
                          <SelectItem key={f} value={f}>
                            {f}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Size</Label>
                      <Input
                        type="number"
                        value={selectedLayer.fontSize}
                        onChange={(e) => updateLayerField({ fontSize: Number(e.target.value) } as Partial<CanvasLayer>)}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Align</Label>
                      <Select
                        value={selectedLayer.align ?? "left"}
                        onValueChange={(v) => updateLayerField({ align: v as "left" | "center" | "right" } as Partial<CanvasLayer>)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="left">Left</SelectItem>
                          <SelectItem value="center">Center</SelectItem>
                          <SelectItem value="right">Right</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Color</Label>
                      <Input
                        type="color"
                        value={selectedLayer.fill}
                        onChange={(e) => updateLayerField({ fill: e.target.value } as Partial<CanvasLayer>)}
                        className="h-9 p-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Weight</Label>
                      <Select
                        value={selectedLayer.fontStyle ?? "normal"}
                        onValueChange={(v) => updateLayerField({ fontStyle: v } as Partial<CanvasLayer>)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="normal">Regular</SelectItem>
                          <SelectItem value="bold">Bold</SelectItem>
                          <SelectItem value="italic">Italic</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </>
              )}

              {(selectedLayer.type === "rect" || selectedLayer.type === "circle") && (
                <div>
                  <Label className="text-xs">Fill color</Label>
                  <Input
                    type="color"
                    value={selectedLayer.fill}
                    onChange={(e) => updateLayerField({ fill: e.target.value } as Partial<CanvasLayer>)}
                    className="h-9 p-1"
                  />
                </div>
              )}

              {selectedLayer.type === "image" && (
                <Button size="sm" variant="outline" asChild className="w-full">
                  <label className="cursor-pointer">
                    Replace image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => updateLayerField({ src: reader.result as string } as Partial<CanvasLayer>);
                        reader.readAsDataURL(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </Button>
              )}

              <Button size="sm" variant="ghost" className="w-full text-destructive" onClick={() => deleteLayer(selectedLayer.id)}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete element
              </Button>
            </div>
          )}

          <Separator className="my-5" />

          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Dynamic variables</p>
          <p className="mb-3 text-xs text-muted-foreground">
            Select a text element, then insert a placeholder. It renders with sample data here and real data when issuing.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DYNAMIC_VARIABLES.map((v) => (
              <button
                key={v.key}
                onClick={() => insertVariable(v.key)}
                className="rounded-full border border-secondary/40 bg-secondary/10 px-2.5 py-1 text-xs font-medium text-primary transition hover:bg-secondary/20"
              >
                {v.label}
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
