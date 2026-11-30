package com.torqra.hybrid

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.launch

// Torqra palette: graphite, card stock, one zinc-chromate accent; tag colours only for verdicts.
private val RED = Color(0xFFE2554B)
private val AMBER = Color(0xFFE0A93B)
private val GREEN = Color(0xFF6FB585)
private val SLATE = Color(0xFF8C959D)
private val PANEL = Color(0xFF13171B)
private val BG = Color(0xFF0D1013)
private val RULE = Color(0xFF2A3138)
private val DIM = Color(0xFFA4ADB5)
private val CHROMATE = Color(0xFFC8D25B)
private val ON_CHROMATE = Color(0xFF14170A)

class InspectionViewModel : ViewModel() {
    var nodes by mutableStateOf(InspectionCore.DOOR_PLUG)
        private set
    var policy by mutableStateOf(Policy())
        private set
    var itarLock by mutableStateOf(false)
    var secondOpinion by mutableStateOf(true)
    var note by mutableStateOf("Inspector A&P-449182 checking tail N7379A door plug before closing")
    var scanning by mutableStateOf(false)
        private set
    var findings by mutableStateOf<VisionFindings?>(null)
        private set
    var attempts by mutableStateOf<List<TorqraVisionEngine.Attempt>>(emptyList())
        private set
    var ledgerStatus by mutableStateOf("No records yet")
        private set
    var redacted by mutableStateOf(0)
        private set

    private var engine = TorqraVisionEngine()

    // Rules are re-applied on every read: changing a record never needs a new model call.
    val fused get() = InspectionCore.fuse(nodes, findings, policy.torqueSpecFtLbs, policy.minVisionConfidence)
    val decision get() = InspectionCore.decide(fused)

    init {
        viewModelScope.launch {
            policy = RemotePolicy.load()
            itarLock = policy.itarLock
            engine = TorqraVisionEngine(policy.cloudModel)
            AuditLedger.signIn()
        }
        // Separate coroutine: a Gemini Nano download can take minutes and must not delay startup.
        viewModelScope.launch { engine.prepareOnDeviceModel() }
    }

    fun toggleSignOff(code: String) {
        nodes = nodes.map { if (it.code == code) it.copy(checklistSignedOff = !it.checklistSignedOff) else it }
    }

    fun setTorque(code: String, value: Double) {
        nodes = nodes.map { if (it.code == code) it.copy(loggedTorqueFtLbs = value) else it }
    }

    /** [source] is "camera" or "sample_frame" (the bundled simulated panel, still read by a real model). */
    fun scan(frame: Bitmap, source: String = "camera") {
        if (scanning) return
        scanning = true
        viewModelScope.launch {
            try {
                val scrubbed = InspectionCore.scrub(note)
                redacted = scrubbed.count
                val result = engine.look(
                    frame = labelledFrame(frame, nodes),
                    nodes = nodes,
                    scrubbedNote = scrubbed.text,
                    itarLock = itarLock,
                    minConfidence = policy.minVisionConfidence,
                    allowCloudSecondOpinion = secondOpinion,
                )
                findings = result.findings
                attempts = result.attempts
                val d = decision
                ledgerStatus = AuditLedger.append(
                    mapOf(
                        "blueprintId" to "b737-med-door-plug",
                        "source" to source,
                        "status" to d.status.name,
                        "locked" to d.locked,
                        "mismatchCount" to d.mismatchCount,
                        "visuallyVerified" to d.verifiedCount,
                        "totalFasteners" to d.total,
                        "inferenceSource" to result.attempts.firstOrNull()?.source,
                        "latencyMs" to result.attempts.firstOrNull()?.latencyMs,
                        "redactedCount" to scrubbed.count,
                    )
                )
            } finally {
                scanning = false
            }
        }
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(background = BG, surface = PANEL, primary = CHROMATE)) {
                TorqraScreen()
            }
        }
    }
}

private fun stateColor(s: FastenerState): Color = when (s) {
    FastenerState.VERIFIED_NOMINAL -> GREEN
    FastenerState.UNVERIFIED -> SLATE
    FastenerState.UNDER_TORQUED, FastenerState.MISSING_COTTER_PIN -> AMBER
    else -> RED
}

@Composable
fun TorqraScreen(vm: InspectionViewModel = viewModel()) {
    val context = LocalContext.current
    var hasCamera by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }
    val askCamera = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { hasCamera = it }
    var previewView by remember { mutableStateOf<PreviewView?>(null) }
    // Sample frame: a bundled render of the door-plug panel (same drawing as the web app's simulated
    // frame) for emulators with no real camera. It goes through the same real model call.
    var sampleFrame by remember { mutableStateOf<Bitmap?>(null) }
    val fused = vm.fused
    val decision = vm.decision

    Row(
        Modifier.fillMaxSize().background(BG).padding(12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Left: camera + controls
        Column(Modifier.weight(1.2f).verticalScroll(rememberScrollState())) {
            Text("TORQRA", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 20.sp, letterSpacing = 3.sp)
            Text("The checklist says it's done. Torqra checks.", color = SLATE, fontSize = 12.sp)
            Spacer(Modifier.height(8.dp))
            Box(
                Modifier.fillMaxWidth().aspectRatio(2f).background(Color.Black, RoundedCornerShape(4.dp))
                    .border(1.dp, RULE, RoundedCornerShape(4.dp))
            ) {
                val sample = sampleFrame
                if (sample != null) {
                    Image(sample.asImageBitmap(), "Sample frame", Modifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
                    GuideOverlay(vm.nodes, fused)
                    Text(
                        "SAMPLE FRAME · simulated panel, read by a real model",
                        color = Color.White, fontSize = 10.sp, fontFamily = FontFamily.Monospace,
                        modifier = Modifier.align(Alignment.TopStart).background(Color(0xCC0D1013)).padding(4.dp),
                    )
                } else if (hasCamera) {
                    CameraPreview(Modifier.fillMaxSize()) { previewView = it }
                    GuideOverlay(vm.nodes, fused)
                } else {
                    Button(onClick = { askCamera.launch(Manifest.permission.CAMERA) }, modifier = Modifier.align(Alignment.Center)) {
                        Text("Allow camera")
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(
                    onClick = {
                        val sample = sampleFrame
                        if (sample != null) vm.scan(sample, "sample_frame") else previewView?.bitmap?.let { vm.scan(it) }
                    },
                    enabled = (hasCamera || sampleFrame != null) && !vm.scanning,
                    colors = ButtonDefaults.buttonColors(containerColor = CHROMATE, contentColor = ON_CHROMATE),
                    shape = RoundedCornerShape(3.dp),
                ) { Text(if (vm.scanning) "SCANNING…" else "SCAN FRAME", fontWeight = FontWeight.Bold, letterSpacing = 2.sp) }
                Switch(checked = vm.itarLock, onCheckedChange = { vm.itarLock = it })
                Text("ITAR lock", color = SLATE, fontSize = 12.sp)
                Checkbox(checked = vm.secondOpinion, onCheckedChange = { vm.secondOpinion = it })
                Text("Cloud second opinion", color = SLATE, fontSize = 12.sp)
            }
            OutlinedButton(
                onClick = {
                    sampleFrame = if (sampleFrame == null) {
                        context.assets.open("sample_frame_door_plug.png").use { BitmapFactory.decodeStream(it) }
                    } else null
                },
                enabled = !vm.scanning,
                shape = RoundedCornerShape(3.dp),
            ) { Text(if (sampleFrame == null) "Use sample frame" else "Use live camera", fontSize = 12.sp) }
            OutlinedTextField(
                value = vm.note,
                onValueChange = { vm.note = it },
                label = { Text("Mechanic note (redacted on device before any model)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            vm.attempts.forEach { a ->
                Text(
                    "${a.stage} · ${a.mode} · ran ${a.source ?: "no result"}" + (a.model?.let { " · model $it" } ?: "") +
                        " · ${a.latencyMs} ms" + (a.error?.let { " · $it" } ?: ""),
                    color = if (a.error == null) GREEN else AMBER,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.sp,
                )
            }
            Text(
                "Redacted ${vm.redacted} · torque spec ${vm.policy.torqueSpecFtLbs} ft-lbs " +
                    (if (vm.policy.fromRemote) "(Remote Config)" else "(default)") + " · ${vm.ledgerStatus}",
                color = SLATE, fontFamily = FontFamily.Monospace, fontSize = 11.sp,
            )
        }

        // Right: interlock + per-fastener results and records
        Column(Modifier.weight(1f)) {
            val tone = if (!decision.locked) GREEN else if (decision.status == AirworthinessStatus.AWAITING_VISUAL_VERIFICATION) SLATE else RED
            Column(
                Modifier.fillMaxWidth().border(2.dp, tone, RoundedCornerShape(4.dp)).padding(10.dp)
            ) {
                Text(
                    if (decision.locked) "INTERLOCK LOCKED — ${decision.status.name.replace('_', ' ')}" else "INTERLOCK RELEASED — AIRWORTHY",
                    color = tone, fontWeight = FontWeight.Bold, fontSize = 13.sp,
                )
                Text("${decision.verifiedCount}/${decision.total} visually verified", color = SLATE, fontSize = 12.sp)
                decision.reasons.take(3).forEach { Text("— $it", color = DIM, fontSize = 11.sp) }
            }
            Spacer(Modifier.height(8.dp))
            LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(vm.nodes, key = { it.code }) { node ->
                    val f = fused.first { it.code == node.code }
                    FastenerRow(node, f, onToggleSignOff = { vm.toggleSignOff(node.code) }, onTorque = { vm.setTorque(node.code, it) })
                }
            }
        }
    }
}

@Composable
private fun GuideOverlay(nodes: List<FastenerNode>, fused: List<FusedResult>) {
    Canvas(Modifier.fillMaxSize()) {
        val r = size.minDimension * 0.09f
        nodes.forEach { n ->
            val f = fused.first { it.code == n.code }
            val verified = f.verification == Verification.VISION
            drawCircle(
                color = stateColor(f.state),
                radius = r,
                center = Offset(n.xPct / 100f * size.width, n.yPct / 100f * size.height),
                style = Stroke(
                    width = 3.dp.toPx(),
                    pathEffect = if (verified) null else PathEffect.dashPathEffect(floatArrayOf(14f, 10f)),
                ),
            )
        }
    }
}

@Composable
private fun FastenerRow(node: FastenerNode, f: FusedResult, onToggleSignOff: () -> Unit, onTorque: (Double) -> Unit) {
    var torqueText by remember(node.code) { mutableStateOf(node.loggedTorqueFtLbs.toString()) }
    Column(
        Modifier.fillMaxWidth()
            .background(if (f.recordMismatch) Color(0x22E2554B) else PANEL, RoundedCornerShape(3.dp))
            .border(1.dp, if (f.recordMismatch) RED else RULE, RoundedCornerShape(3.dp))
            .padding(8.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.width(8.dp).height(8.dp).background(stateColor(f.state)))
            Spacer(Modifier.width(6.dp))
            Text(node.code, color = Color.White, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace)
            Spacer(Modifier.width(6.dp))
            Text(
                when (f.verification) {
                    Verification.VISION -> "seen ${(f.confidence!! * 100).toInt()}%"
                    Verification.VISION_LOW_CONFIDENCE -> "unsure ${(f.confidence!! * 100).toInt()}%"
                    Verification.UNVERIFIED -> "not seen"
                },
                color = SLATE, fontSize = 11.sp, fontFamily = FontFamily.Monospace,
            )
            if (f.recordMismatch) {
                Spacer(Modifier.width(6.dp))
                Text("RECORD MISMATCH", color = RED, fontWeight = FontWeight.Bold, fontSize = 11.sp)
            }
        }
        Text(f.action, color = DIM, fontSize = 12.sp)
        f.observation?.takeIf { it.isNotBlank() }?.let { Text("Model saw: $it", color = SLATE, fontSize = 11.sp) }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = node.checklistSignedOff, onCheckedChange = { onToggleSignOff() })
            Text("Checklist signed off", color = SLATE, fontSize = 11.sp)
            Spacer(Modifier.width(8.dp))
            OutlinedTextField(
                value = torqueText,
                onValueChange = {
                    torqueText = it
                    it.toDoubleOrNull()?.let(onTorque)
                },
                label = { Text("Torque log ft-lbs", fontSize = 10.sp) },
                singleLine = true,
                modifier = Modifier.width(140.dp),
            )
        }
    }
}
