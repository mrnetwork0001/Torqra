package com.torqra.hybrid

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import androidx.camera.core.CameraSelector
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner

/** Back-camera preview. Hands the PreviewView out so the screen can grab the current frame. */
@Composable
fun CameraPreview(modifier: Modifier = Modifier, onReady: (PreviewView) -> Unit) {
    val lifecycleOwner = LocalLifecycleOwner.current
    AndroidView(
        modifier = modifier,
        factory = { ctx ->
            PreviewView(ctx).apply {
                scaleType = PreviewView.ScaleType.FILL_CENTER
                // TextureView-backed, so getBitmap() returns exactly what is on screen.
                implementationMode = PreviewView.ImplementationMode.COMPATIBLE
                val future = ProcessCameraProvider.getInstance(ctx)
                future.addListener({
                    val provider = future.get()
                    val preview = Preview.Builder().build().also { it.setSurfaceProvider(surfaceProvider) }
                    provider.unbindAll()
                    provider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA, preview)
                }, ContextCompat.getMainExecutor(ctx))
                onReady(this)
            }
        },
    )
}

/**
 * Prepares the frame the model sees: scaled down, with the same dashed guide circles and
 * fastener codes the mechanic sees, so the model can name each position.
 */
fun labelledFrame(src: Bitmap, nodes: List<FastenerNode>, maxWidth: Int = 1024): Bitmap {
    val scale = if (src.width > maxWidth) maxWidth.toFloat() / src.width else 1f
    val bmp = Bitmap.createScaledBitmap(src, (src.width * scale).toInt(), (src.height * scale).toInt(), true)
        .copy(Bitmap.Config.ARGB_8888, true)
    val canvas = Canvas(bmp)
    val radius = minOf(bmp.width, bmp.height) * 0.09f
    val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = bmp.width * 0.003f
        color = Color.WHITE
        pathEffect = DashPathEffect(floatArrayOf(10f, 8f), 0f)
    }
    val labelBg = Paint().apply { color = Color.argb(215, 15, 18, 24) }
    val text = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = bmp.width * 0.026f
        isFakeBoldText = true
    }
    for (n in nodes) {
        val cx = n.xPct / 100f * bmp.width
        val cy = n.yPct / 100f * bmp.height
        canvas.drawCircle(cx, cy, radius, ring)
        val w = text.measureText(n.code)
        val ty = cy + radius + text.textSize * 1.2f
        canvas.drawRect(cx - w / 2 - 6, ty - text.textSize, cx + w / 2 + 6, ty + 6, labelBg)
        canvas.drawText(n.code, cx - w / 2, ty, text)
    }
    return bmp
}
