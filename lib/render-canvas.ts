import type { HardwareBlueprint, HardwareFastenerNode } from "./inspection-core";

/**
 * Draws the simulated hardware as a neutral, camera-like frame. It deliberately uses NO
 * status colours or text about defects: the model has to see an empty hole as an empty hole.
 * Status colours live only in the HTML overlay drawn on top, after the model has answered.
 */
export function renderSimulatedFrame(
  canvas: HTMLCanvasElement,
  bp: HardwareBlueprint,
  nodes: HardwareFastenerNode[]
): string {
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const w = canvas.width;
  const h = canvas.height;

  // Brushed aluminium panel
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#5b6573");
  grad.addColorStop(0.5, "#6d7887");
  grad.addColorStop(1, "#525b68");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  for (let y = 0; y < h; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Structural frame, guide tracks, beams
  ctx.strokeStyle = "#2f3640";
  ctx.lineWidth = 3;
  ctx.strokeRect(w * 0.14, h * 0.1, w * 0.72, h * 0.8);
  ctx.fillStyle = "rgba(40,46,56,0.55)";
  ctx.fillRect(w * 0.22, h * 0.12, w * 0.08, h * 0.76);
  ctx.fillRect(w * 0.7, h * 0.12, w * 0.08, h * 0.76);
  ctx.fillStyle = "rgba(40,46,56,0.35)";
  ctx.fillRect(w * 0.16, h * 0.22, w * 0.68, h * 0.06);
  ctx.fillRect(w * 0.16, h * 0.71, w * 0.68, h * 0.06);

  ctx.fillStyle = "#1f242c";
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(bp.airframeOrSystem, w * 0.16, h * 0.07);

  for (const node of nodes) {
    const cx = (node.xPct / 100) * w;
    const cy = (node.yPct / 100) * h;

    // Mounting pad (same for every fastener)
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fillStyle = "#8a94a3";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#3b434f";
    ctx.stroke();

    if (!node.boltInstalled) {
      // Empty bore: a dark hole, nothing else
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fillStyle = "#0b0d10";
      ctx.fill();
    } else {
      // Hex bolt head with shank
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const hx = cx + 16 * Math.cos(a);
        const hy = cy + 16 * Math.sin(a);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fillStyle = "#c3cad3";
      ctx.fill();
      ctx.strokeStyle = "#4b5360";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#79828f";
      ctx.fill();

      if (node.cotterPinInstalled) {
        ctx.beginPath();
        ctx.moveTo(cx - 21, cy - 4);
        ctx.lineTo(cx + 21, cy + 4);
        ctx.strokeStyle = "#f1f5f9";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    if (node.hasStructuralCrack) {
      ctx.beginPath();
      ctx.moveTo(cx - 27, cy - 23);
      ctx.lineTo(cx - 13, cy - 9);
      ctx.lineTo(cx - 19, cy + 5);
      ctx.lineTo(cx - 6, cy + 25);
      ctx.strokeStyle = "#111418";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    drawCodeLabel(ctx, node.code, cx, cy + 44);
  }

  try {
    return canvas.toDataURL("image/png");
  } catch {
    return "";
  }
}

function drawCodeLabel(ctx: CanvasRenderingContext2D, code: string, x: number, y: number) {
  ctx.font = "bold 12px ui-monospace, SFMono-Regular, Menlo, monospace";
  const tw = ctx.measureText(code).width;
  ctx.fillStyle = "rgba(15,18,24,0.85)";
  ctx.fillRect(x - tw / 2 - 4, y - 11, tw + 8, 16);
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(code, x - tw / 2, y + 1);
}

/**
 * Draws the live camera frame plus alignment guides and position labels, so both the
 * mechanic and the model can map each labelled position to a fastener code.
 * Returns a JPEG data URL when `capture` is true.
 */
export function renderCameraFrame(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  nodes: HardwareFastenerNode[],
  capture: boolean,
  drawGuides = true
): string {
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const w = canvas.width;
  const h = canvas.height;
  if (video.readyState >= 2 && video.videoWidth > 0) {
    // Cover-fit the video into the canvas
    const vr = video.videoWidth / video.videoHeight;
    const cr = w / h;
    let sx = 0;
    let sy = 0;
    let sw = video.videoWidth;
    let sh = video.videoHeight;
    if (vr > cr) {
      sw = sh * cr;
      sx = (video.videoWidth - sw) / 2;
    } else {
      sh = sw / cr;
      sy = (video.videoHeight - sh) / 2;
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
  } else {
    ctx.fillStyle = "#0b0f19";
    ctx.fillRect(0, 0, w, h);
  }

  for (const node of drawGuides ? nodes : []) {
    const cx = (node.xPct / 100) * w;
    const cy = (node.yPct / 100) * h;
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawCodeLabel(ctx, node.code, cx, cy + 50);
  }

  if (!capture) return "";
  try {
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return "";
  }
}
