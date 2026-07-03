export type LayerType = "text" | "rect" | "line" | "image" | "circle";

export interface BaseLayer {
  id: string;
  type: LayerType;
  x: number;
  y: number;
  rotation?: number;
  visible?: boolean;
  locked?: boolean;
}

export interface TextLayer extends BaseLayer {
  type: "text";
  text: string;
  fontFamily: string;
  fontSize: number;
  fontStyle?: string;
  fill: string;
  align?: "left" | "center" | "right";
  width?: number;
  letterSpacing?: number;
}

export interface RectLayer extends BaseLayer {
  type: "rect";
  width: number;
  height: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  cornerRadius?: number;
}

export interface CircleLayer extends BaseLayer {
  type: "circle";
  radius: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface LineLayer extends BaseLayer {
  type: "line";
  points: number[];
  stroke: string;
  strokeWidth: number;
}

export interface ImageLayer extends BaseLayer {
  type: "image";
  src: string;
  width: number;
  height: number;
}

export type CanvasLayer = TextLayer | RectLayer | CircleLayer | LineLayer | ImageLayer;

export interface CanvasData {
  width: number;
  height: number;
  background: string;
  layers: CanvasLayer[];
}

export const EMPTY_CANVAS: CanvasData = {
  width: 1200,
  height: 850,
  background: "#ffffff",
  layers: [],
};

export const DYNAMIC_VARIABLES = [
  { key: "student_name", label: "Student Name" },
  { key: "course_name", label: "Course Name" },
  { key: "certificate_id", label: "Certificate ID" },
  { key: "issue_date", label: "Issue Date" },
  { key: "completion_date", label: "Completion Date" },
  { key: "verification_link", label: "Verification Link" },
] as const;

export const SAMPLE_VARIABLE_VALUES: Record<string, string> = {
  student_name: "Jordan Lee",
  course_name: "Advanced Data Science",
  certificate_id: "LNFY-A1B2C3D4",
  issue_date: "July 3, 2026",
  completion_date: "June 28, 2026",
  verification_link: "learnify.ai/verify/LNFY-A1B2C3D4",
};

export function substituteVariables(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-zA-Z_]+)\s*\}\}/g, (match, key: string) => {
    return values[key] ?? match;
  });
}

export function parseCanvasData(raw: string | null | undefined): CanvasData {
  if (!raw) return { ...EMPTY_CANVAS, layers: [] };
  try {
    const parsed = JSON.parse(raw) as Partial<CanvasData>;
    return {
      width: parsed.width ?? EMPTY_CANVAS.width,
      height: parsed.height ?? EMPTY_CANVAS.height,
      background: parsed.background ?? EMPTY_CANVAS.background,
      layers: Array.isArray(parsed.layers) ? parsed.layers : [],
    };
  } catch {
    return { ...EMPTY_CANVAS, layers: [] };
  }
}

export function serializeCanvasData(data: CanvasData): string {
  return JSON.stringify(data);
}
