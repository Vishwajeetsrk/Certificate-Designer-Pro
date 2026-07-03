import { db, templatesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

interface ThemeConfig {
  name: string;
  colorTheme: string;
  background: string;
  primary: string;
  accent: string;
  textDark: string;
  textMuted: string;
}

const THEMES: ThemeConfig[] = [
  {
    name: "Navy & Gold Achievement",
    colorTheme: "navy-gold",
    background: "#0b1f3f",
    primary: "#0b1f3f",
    accent: "#d4af37",
    textDark: "#0b1f3f",
    textMuted: "#5b6b85",
  },
  {
    name: "Emerald Excellence",
    colorTheme: "emerald-gold",
    background: "#064e3b",
    primary: "#064e3b",
    accent: "#d4af37",
    textDark: "#064e3b",
    textMuted: "#4b6b62",
  },
  {
    name: "Royal Purple Honors",
    colorTheme: "royal-purple-gold",
    background: "#3b0764",
    primary: "#3b0764",
    accent: "#d4af37",
    textDark: "#3b0764",
    textMuted: "#6b5b7f",
  },
  {
    name: "Royal Blue Distinction",
    colorTheme: "royal-blue-gold",
    background: "#1e3a8a",
    primary: "#1e3a8a",
    accent: "#d4af37",
    textDark: "#1e3a8a",
    textMuted: "#5b6785",
  },
];

const WIDTH = 1200;
const HEIGHT = 850;

function buildCanvasData(theme: ThemeConfig) {
  const cx = WIDTH / 2;

  return {
    width: WIDTH,
    height: HEIGHT,
    background: "#ffffff",
    layers: [
      { id: "bg-frame", type: "rect", x: 0, y: 0, width: WIDTH, height: HEIGHT, fill: "#ffffff" },
      { id: "outer-border", type: "rect", x: 24, y: 24, width: WIDTH - 48, height: HEIGHT - 48, fill: "transparent", stroke: theme.primary, strokeWidth: 3 },
      { id: "inner-border", type: "rect", x: 40, y: 40, width: WIDTH - 80, height: HEIGHT - 80, fill: "transparent", stroke: theme.accent, strokeWidth: 1.5 },

      { id: "top-band", type: "rect", x: 0, y: 0, width: WIDTH, height: 14, fill: theme.primary },
      { id: "bottom-band", type: "rect", x: 0, y: HEIGHT - 14, width: WIDTH, height: 14, fill: theme.primary },

      { id: "corner-tl", type: "circle", x: 90, y: 90, radius: 6, fill: theme.accent },
      { id: "corner-tr", type: "circle", x: WIDTH - 90, y: 90, radius: 6, fill: theme.accent },
      { id: "corner-bl", type: "circle", x: 90, y: HEIGHT - 90, radius: 6, fill: theme.accent },
      { id: "corner-br", type: "circle", x: WIDTH - 90, y: HEIGHT - 90, radius: 6, fill: theme.accent },

      { id: "brand-label", type: "text", x: cx - 140, y: 92, width: 280, text: "LEARNIFY AI", fontFamily: "Montserrat", fontSize: 18, fontStyle: "700", fill: theme.textMuted, align: "center", letterSpacing: 4 },

      { id: "title", type: "text", x: cx - 320, y: 140, width: 640, text: "Certificate of Achievement", fontFamily: "Playfair Display", fontSize: 46, fontStyle: "700", fill: theme.textDark, align: "center" },

      { id: "title-underline", type: "line", points: [cx - 90, 205, cx + 90, 205], stroke: theme.accent, strokeWidth: 2 },

      { id: "presented-label", type: "text", x: cx - 250, y: 240, width: 500, text: "This certificate is proudly presented to", fontFamily: "Inter", fontSize: 16, fill: theme.textMuted, align: "center" },

      { id: "student-name", type: "text", x: cx - 400, y: 290, width: 800, text: "{{student_name}}", fontFamily: "Playfair Display", fontSize: 56, fontStyle: "700italic", fill: theme.primary, align: "center" },

      { id: "name-underline", type: "line", points: [cx - 220, 370, cx + 220, 370], stroke: theme.textMuted, strokeWidth: 1 },

      { id: "completion-text", type: "text", x: cx - 350, y: 400, width: 700, text: "for successfully completing the course", fontFamily: "Inter", fontSize: 16, fill: theme.textMuted, align: "center" },

      { id: "course-name", type: "text", x: cx - 400, y: 434, width: 800, text: "{{course_name}}", fontFamily: "Montserrat", fontSize: 30, fontStyle: "700", fill: theme.textDark, align: "center" },

      { id: "completion-date-label", type: "text", x: cx - 400, y: 490, width: 800, text: "Completed on {{completion_date}}", fontFamily: "Inter", fontSize: 15, fill: theme.textMuted, align: "center" },

      { id: "seal-outer", type: "circle", x: cx, y: 620, radius: 62, fill: theme.primary },
      { id: "seal-inner", type: "circle", x: cx, y: 620, radius: 48, fill: "transparent", stroke: theme.accent, strokeWidth: 2 },
      { id: "seal-star", type: "text", x: cx - 60, y: 600, width: 120, text: "★", fontFamily: "Inter", fontSize: 34, fill: theme.accent, align: "center" },

      { id: "sig-line-left", type: "line", points: [180, 700, 420, 700], stroke: theme.textMuted, strokeWidth: 1 },
      { id: "sig-label-left", type: "text", x: 180, y: 710, width: 240, text: "Program Director", fontFamily: "Inter", fontSize: 13, fill: theme.textMuted, align: "center" },

      { id: "sig-line-right", type: "line", points: [WIDTH - 420, 700, WIDTH - 180, 700], stroke: theme.textMuted, strokeWidth: 1 },
      { id: "sig-label-right", type: "text", x: WIDTH - 420, y: 710, width: 240, text: "{{issue_date}}", fontFamily: "Inter", fontSize: 13, fill: theme.textMuted, align: "center" },

      { id: "cert-id", type: "text", x: cx - 300, y: 760, width: 600, text: "Certificate ID: {{certificate_id}}", fontFamily: "Inter", fontSize: 12, fill: theme.textMuted, align: "center" },
      { id: "verify-link", type: "text", x: cx - 300, y: 780, width: 600, text: "Verify at {{verification_link}}", fontFamily: "Inter", fontSize: 12, fill: theme.textMuted, align: "center" },
    ],
  };
}

async function seed() {
  for (const theme of THEMES) {
    const existing = await db.select().from(templatesTable).where(eq(templatesTable.name, theme.name)).limit(1);
    const canvasData = JSON.stringify(buildCanvasData(theme));

    if (existing.length > 0) {
      await db.update(templatesTable).set({ canvasData, colorTheme: theme.colorTheme }).where(eq(templatesTable.id, existing[0].id));
      console.log(`Updated template: ${theme.name}`);
    } else {
      await db.insert(templatesTable).values({
        name: theme.name,
        category: "certificate",
        colorTheme: theme.colorTheme,
        thumbnailUrl: "",
        canvasData,
      });
      console.log(`Inserted template: ${theme.name}`);
    }
  }

  console.log("Seeding complete.");
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
