export type Pattern = "diagonal" | "center" | "horizontal" | "custom";
export type FontFamily = "sans" | "serif" | "mono";

export interface WatermarkSettings {
  text: string;
  secondary: string;
  pattern: Pattern;
  fontSize: number;
  fontFamily: FontFamily;
  fontWeight: number;
  color: string;
  opacity: number;
  rotation: number;
  spacingX: number;
  spacingY: number;
  positionX: number;
  positionY: number;
}

export const INITIAL_SETTINGS: WatermarkSettings = {
  text: "KHUSUS BU KOS",
  secondary: "TIDAK UNTUK DISEBARLUASKAN",
  pattern: "diagonal",
  fontSize: 25,
  fontFamily: "sans",
  fontWeight: 700,
  color: "#B4533C",
  opacity: 32,
  rotation: 330,
  spacingX: 42,
  spacingY: 52,
  positionX: 50,
  positionY: 50,
};

export interface Size {
  width: number;
  height: number;
}

export const hasWatermark = (settings: WatermarkSettings) =>
  Boolean(settings.text.trim() || settings.secondary.trim()) && settings.opacity > 0;

export function watermarkSurface(width: number, height: number) {
  const unit = Math.max(1, Math.min(width, height) / 600, Math.max(width, height) / 2400);
  return { unit, width: width / unit, height: height / unit };
}

export function watermarkAngle(settings: WatermarkSettings) {
  return (settings.rotation * Math.PI) / 180;
}

export function forEachWatermark(
  surface: Size,
  stamp: Size,
  settings: WatermarkSettings,
  visit: (x: number, y: number) => void,
) {
  const { width, height } = surface;
  const angle = watermarkAngle(settings);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);
  const extentX = (stamp.width * absCos + stamp.height * absSin) / 2;
  const extentY = (stamp.width * absSin + stamp.height * absCos) / 2;

  if (settings.pattern === "center" || settings.pattern === "custom") {
    const x = settings.pattern === "center" ? 0.5 : settings.positionX / 100;
    const y = settings.pattern === "center" ? 0.5 : settings.positionY / 100;
    const insetX = Math.min(extentX, width / 2);
    const insetY = Math.min(extentY, height / 2);
    visit(insetX + (width - 2 * insetX) * x, insetY + (height - 2 * insetY) * y);
    return;
  }

  const stepX = stamp.width + settings.spacingX;
  const stepY = stamp.height + settings.spacingY;
  const boundX = (width * absCos + height * absSin + stamp.width) / 2;
  const boundY = (width * absSin + height * absCos + stamp.height) / 2;
  const rows = Math.floor(boundY / stepY);

  for (let row = -rows; row <= rows; row++) {
    const gridY = row * stepY;
    const stagger = settings.pattern === "diagonal" && row % 2 !== 0 ? 0.5 : 0;
    const firstColumn = Math.ceil(-boundX / stepX - stagger);
    const lastColumn = Math.floor(boundX / stepX - stagger);
    for (let col = firstColumn; col <= lastColumn; col++) {
      const gridX = (col + stagger) * stepX;
      const x = width / 2 + gridX * cos - gridY * sin;
      const y = height / 2 + gridX * sin + gridY * cos;
      if (x + extentX >= 0 && x - extentX <= width && y + extentY >= 0 && y - extentY <= height) {
        visit(x, y);
      }
    }
  }
}
