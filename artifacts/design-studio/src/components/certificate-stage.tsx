import { forwardRef, useImperativeHandle, useRef } from "react";
import { Stage, Layer, Text, Rect, Circle, Line, Image as KonvaImage, Transformer } from "react-konva";
import type Konva from "konva";
import useImage from "use-image";
import { CanvasData, CanvasLayer, substituteVariables } from "@/lib/canvas-types";
import { PDFDocument } from "pdf-lib";

interface CertificateStageProps {
  data: CanvasData;
  variableValues?: Record<string, string>;
  scale?: number;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onChange?: (layer: CanvasLayer) => void;
  interactive?: boolean;
}

export interface CertificateStageHandle {
  exportPng: () => string;
  exportPdf: () => Promise<Uint8Array>;
}

function ImageLayerNode({ layer, ...rest }: { layer: Extract<CanvasLayer, { type: "image" }> } & Record<string, unknown>) {
  const [img] = useImage(layer.src, "anonymous");
  return <KonvaImage image={img} width={layer.width} height={layer.height} {...rest} />;
}

function renderLayer(
  layer: CanvasLayer,
  variableValues: Record<string, string>,
  interactive: boolean,
  onSelect?: (id: string | null) => void,
  onChange?: (layer: CanvasLayer) => void,
) {
  const common = {
    id: layer.id,
    x: layer.x,
    y: layer.y,
    rotation: layer.rotation ?? 0,
    draggable: interactive && !layer.locked,
    visible: layer.visible !== false,
    onClick: interactive ? () => onSelect?.(layer.id) : undefined,
    onTap: interactive ? () => onSelect?.(layer.id) : undefined,
    onDragEnd: interactive
      ? (e: Konva.KonvaEventObject<DragEvent>) => {
          onChange?.({ ...layer, x: e.target.x(), y: e.target.y() });
        }
      : undefined,
    onTransformEnd: interactive
      ? (e: Konva.KonvaEventObject<Event>) => {
          const node = e.target;
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          const base = {
            ...layer,
            x: node.x(),
            y: node.y(),
            rotation: node.rotation(),
          };
          if ("width" in base && "height" in base) {
            onChange?.({
              ...base,
              width: Math.max(5, (base.width as number) * scaleX),
              height: Math.max(5, (base.height as number) * scaleY),
            } as CanvasLayer);
          } else if (base.type === "text") {
            onChange?.({ ...base, fontSize: Math.max(6, base.fontSize * scaleY) });
          } else if (base.type === "circle") {
            onChange?.({ ...base, radius: Math.max(5, base.radius * scaleX) });
          } else {
            onChange?.(base);
          }
        }
      : undefined,
  };

  switch (layer.type) {
    case "text":
      return (
        <Text
          key={layer.id}
          {...common}
          text={substituteVariables(layer.text, variableValues)}
          fontFamily={layer.fontFamily}
          fontSize={layer.fontSize}
          fontStyle={layer.fontStyle ?? "normal"}
          fill={layer.fill}
          align={layer.align ?? "left"}
          width={layer.width}
          letterSpacing={layer.letterSpacing ?? 0}
        />
      );
    case "rect":
      return (
        <Rect
          key={layer.id}
          {...common}
          width={layer.width}
          height={layer.height}
          fill={layer.fill}
          stroke={layer.stroke}
          strokeWidth={layer.strokeWidth ?? 0}
          cornerRadius={layer.cornerRadius ?? 0}
        />
      );
    case "circle":
      return (
        <Circle
          key={layer.id}
          {...common}
          radius={layer.radius}
          fill={layer.fill}
          stroke={layer.stroke}
          strokeWidth={layer.strokeWidth ?? 0}
        />
      );
    case "line":
      return <Line key={layer.id} {...common} points={layer.points} stroke={layer.stroke} strokeWidth={layer.strokeWidth} />;
    case "image":
      return <ImageLayerNode key={layer.id} layer={layer} {...common} />;
    default:
      return null;
  }
}

export const CertificateStage = forwardRef<CertificateStageHandle, CertificateStageProps>(
  ({ data, variableValues = {}, scale = 1, selectedId, onSelect, onChange, interactive = false }, ref) => {
    const stageRef = useRef<Konva.Stage>(null);
    const transformerRef = useRef<Konva.Transformer>(null);

    useImperativeHandle(ref, () => ({
      exportPng: () => {
        const stage = stageRef.current;
        if (!stage) return "";
        return stage.toDataURL({ pixelRatio: 2 });
      },
      exportPdf: async () => {
        const stage = stageRef.current;
        if (!stage) return new Uint8Array();
        const dataUrl = stage.toDataURL({ pixelRatio: 2 });
        const pdfDoc = await PDFDocument.create();
        const pngImage = await pdfDoc.embedPng(dataUrl);
        const page = pdfDoc.addPage([data.width, data.height]);
        page.drawImage(pngImage, { x: 0, y: 0, width: data.width, height: data.height });
        return await pdfDoc.save();
      },
    }));

    return (
      <Stage
        ref={stageRef}
        width={data.width * scale}
        height={data.height * scale}
        scaleX={scale}
        scaleY={scale}
        onMouseDown={(e) => {
          if (interactive && e.target === e.target.getStage()) {
            onSelect?.(null);
          }
        }}
      >
        <Layer>
          <Rect x={0} y={0} width={data.width} height={data.height} fill={data.background} listening={false} />
          {data.layers.map((layer) => renderLayer(layer, variableValues, interactive, onSelect, onChange))}
          {interactive && selectedId && (
            <TransformerBinder stageRef={stageRef} selectedId={selectedId} transformerRef={transformerRef} />
          )}
        </Layer>
      </Stage>
    );
  },
);
CertificateStage.displayName = "CertificateStage";

function TransformerBinder({
  stageRef,
  selectedId,
  transformerRef,
}: {
  stageRef: React.RefObject<Konva.Stage | null>;
  selectedId: string;
  transformerRef: React.RefObject<Konva.Transformer | null>;
}) {
  const attach = () => {
    const stage = stageRef.current;
    const tr = transformerRef.current;
    if (!stage || !tr) return;
    const node = stage.findOne(`#${selectedId}`);
    if (node) {
      tr.nodes([node]);
      tr.getLayer()?.batchDraw();
    } else {
      tr.nodes([]);
    }
  };
  setTimeout(attach, 0);
  return <Transformer ref={transformerRef} rotateEnabled boundBoxFunc={(oldBox, newBox) => newBox} />;
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadBytes(bytes: Uint8Array, filename: string, mime: string) {
  const blob = new Blob([bytes.slice().buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  URL.revokeObjectURL(url);
}
