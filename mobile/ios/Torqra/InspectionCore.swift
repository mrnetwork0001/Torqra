import Foundation

// Swift port of lib/inspection-core.ts: the same release rules on every platform.
// Models observe, rules decide; the worse of camera vs records wins; no confident
// visual check of every fastener means no release.

enum FastenerState: Int, Comparable {
    case verifiedNominal = 0, unverified, missingCotterPin, underTorqued, missingBolt, fracture
    static func < (a: Self, b: Self) -> Bool { a.rawValue < b.rawValue }
    func worse(_ o: Self) -> Self { max(self, o) }

    var label: String {
        switch self {
        case .verifiedNominal: return "Verified"
        case .unverified: return "Not verified"
        case .missingCotterPin: return "Cotter pin missing"
        case .underTorqued: return "Below torque spec"
        case .missingBolt: return "Bolt missing"
        case .fracture: return "Crack indication"
        }
    }
}

enum Verification { case vision, visionLowConfidence, unverified }

struct FastenerNode: Identifiable, Equatable {
    var id: String { code }
    let code: String
    let label: String
    let partNumber: String
    var xPct: Double
    var yPct: Double
    let targetTorque: Double
    var loggedTorque: Double
    var checklistSignedOff: Bool = true
}

struct VisionFinding {
    let code: String
    let boltPresent: Bool
    let cotterPinPresent: Bool
    let crackVisible: Bool
    let confidence: Double
    let observation: String
}

struct VisionFindings {
    let fasteners: [VisionFinding]
    let hangarCommand: String
}

struct FusedResult: Identifiable {
    var id: String { code }
    let code: String
    let state: FastenerState
    let verification: Verification
    let confidence: Double?
    let observation: String?
    let recordMismatch: Bool
    let checklistSignedOff: Bool
    let action: String
}

struct InterlockDecision {
    let locked: Bool
    let status: String
    let reasons: [String]
    let verifiedCount: Int
    let total: Int
    let mismatchCount: Int
}

enum InspectionCore {
    static let torqueToleranceFraction = 0.92

    /// 737-9 door-plug guide layout. Illustrative values, not maintenance data.
    static let doorPlug: [FastenerNode] = [
        FastenerNode(code: "UL-01", label: "Upper-left arrestor bolt", partNumber: "BACB30NM6K14", xPct: 26, yPct: 25, targetTorque: 45, loggedTorque: 46),
        FastenerNode(code: "UR-02", label: "Upper-right guide fitting bolt", partNumber: "BACB30NM6K14", xPct: 74, yPct: 25, targetTorque: 45, loggedTorque: 0),
        FastenerNode(code: "LL-03", label: "Lower-left hinge guide bolt", partNumber: "BACB30NM6K16", xPct: 26, yPct: 74, targetTorque: 45, loggedTorque: 18.5),
        FastenerNode(code: "LR-04", label: "Lower-right hinge arrestor bolt", partNumber: "BACB30NM6K16", xPct: 74, yPct: 74, targetTorque: 45, loggedTorque: 45.5),
    ]

    private static let scrubRules: [(String, String, String)] = [
        ("A&P license", #"\bA&P-\d{4,9}\b"#, "[REDACTED_AP_BADGE]"),
        ("ITAR serial", #"\bITAR-\d{4,9}\b"#, "[REDACTED_ITAR_SERIAL]"),
        ("SSN", #"\b\d{3}-\d{2}-\d{4}\b"#, "[REDACTED_SSN]"),
        ("Tail number", #"#?\bN[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2}\b"#, "[REDACTED_TAIL]"),
    ]

    /// Stage 0: runs on the device before any model sees the note.
    static func scrub(_ raw: String) -> (text: String, count: Int) {
        var text = raw
        var count = 0
        for (_, pattern, replacement) in scrubRules {
            guard let re = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]) else { continue }
            let range = NSRange(text.startIndex..., in: text)
            count += re.numberOfMatches(in: text, range: range)
            text = re.stringByReplacingMatches(in: text, range: range, withTemplate: replacement)
        }
        return (text, count)
    }

    private static func position(_ x: Double, _ y: Double) -> String {
        let v = y < 40 ? "upper" : y > 60 ? "lower" : "middle"
        let h = x < 40 ? "left" : x > 60 ? "right" : "center"
        return v == "middle" && h == "center" ? "center" : "\(v)-\(h)"
    }

    /// No record or telemetry data in the prompt, so the model cannot echo the paperwork.
    static func visionPrompt(nodes: [FastenerNode], scrubbedNote: String) -> String {
        var s = "You inspect aircraft hardware in a camera photo of a test panel aligned to labelled guide circles. "
        s += "For each labelled position report whether a bolt head or nut is installed, whether a split cotter pin is visible, "
        s += "and whether a crack is visible. If a position is blurry or blocked, give low confidence instead of guessing.\nPositions:\n"
        for n in nodes { s += "- \(n.code) (\(position(n.xPct, n.yPct)))\n" }
        s += "Mechanic note: \"\(scrubbedNote)\"\n"
        s += #"Reply with JSON only: {"fasteners":[{"code":"UL-01","boltPresent":true,"cotterPinPresent":true,"crackVisible":false,"confidence":0.9,"observation":"short"}],"immediateHangarCommand":"one sentence"}"#
        return s
    }

    /// Tolerant parser: strips code fences and prose; drops unknown or malformed entries.
    static func parseVision(_ text: String?, validCodes: [String]) -> VisionFindings? {
        guard var body = text?.trimmingCharacters(in: .whitespacesAndNewlines), !body.isEmpty else { return nil }
        if let fence = body.range(of: #"```(?:json)?\s*([\s\S]*?)```"#, options: .regularExpression) {
            body = String(body[fence]).replacingOccurrences(of: #"```(?:json)?"#, with: "", options: .regularExpression)
        }
        guard let start = body.firstIndex(of: "{"), let end = body.lastIndex(of: "}"), start < end,
              let data = String(body[start...end]).data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let arr = obj["fasteners"] as? [[String: Any]] else { return nil }
        let allowed = Set(validCodes.map { $0.uppercased() })
        var seen = Set<String>()
        var out: [VisionFinding] = []
        for r in arr {
            let code = (r["code"] as? String ?? "").trimmingCharacters(in: .whitespaces).uppercased()
            guard allowed.contains(code), !seen.contains(code),
                  let bolt = r["boltPresent"] as? Bool,
                  let pin = r["cotterPinPresent"] as? Bool,
                  let crack = r["crackVisible"] as? Bool else { continue }
            seen.insert(code)
            let conf = min(1, max(0, (r["confidence"] as? NSNumber)?.doubleValue ?? 0))
            out.append(VisionFinding(code: code, boltPresent: bolt, cotterPinPresent: bolt && pin,
                                     crackVisible: crack, confidence: conf,
                                     observation: String((r["observation"] as? String ?? "").prefix(160))))
        }
        return out.isEmpty ? nil : VisionFindings(fasteners: out, hangarCommand: obj["immediateHangarCommand"] as? String ?? "")
    }

    static func fuse(_ nodes: [FastenerNode], vision: VisionFindings?, torqueSpec: Double, minConfidence: Double) -> [FusedResult] {
        let byCode = Dictionary(uniqueKeysWithValues: (vision?.fasteners ?? []).map { ($0.code, $0) })
        return nodes.map { n in
            let rule: FastenerState = n.loggedTorque < torqueSpec * torqueToleranceFraction ? .underTorqued : .verifiedNominal
            let f = byCode[n.code]
            let vState: FastenerState? = f.map {
                $0.crackVisible ? .fracture : !$0.boltPresent ? .missingBolt : !$0.cotterPinPresent ? .missingCotterPin : .verifiedNominal
            }
            let verification: Verification
            let state: FastenerState
            if let f, let vState, f.confidence >= minConfidence {
                verification = .vision
                state = vState.worse(rule)
            } else if let vState {
                verification = .visionLowConfidence
                state = rule.worse(.unverified).worse(vState > .unverified ? vState : .unverified)
            } else {
                verification = .unverified
                state = rule.worse(.unverified)
            }
            let mismatch = n.checklistSignedOff && (vState == .missingBolt || vState == .missingCotterPin)
            let action: String
            switch state {
            case .fracture: action = "Crack indication: stop, NDT inspection required"
            case .missingBolt: action = "Install \(n.partNumber), torque to \(Int(torqueSpec)) ft-lbs, pin it"
            case .underTorqued: action = "Re-torque from \(n.loggedTorque) to \(Int(torqueSpec)) ft-lbs"
            case .missingCotterPin: action = "Install split cotter pin"
            case .unverified: action = verification == .visionLowConfidence ? "Model unsure: re-aim or inspect by hand" : "Not visually verified yet"
            case .verifiedNominal: action = "Visually verified"
            }
            return FusedResult(code: n.code, state: state, verification: verification, confidence: f?.confidence,
                               observation: f?.observation, recordMismatch: mismatch,
                               checklistSignedOff: n.checklistSignedOff, action: action)
        }
    }

    static func decide(_ fused: [FusedResult]) -> InterlockDecision {
        var reasons: [String] = fused.filter(\.recordMismatch).map { "\($0.code): checklist signed off, camera sees missing hardware" }
        for f in fused {
            if f.state == .fracture { reasons.append("\(f.code): crack indication") }
            if f.state == .missingBolt && !f.recordMismatch { reasons.append("\(f.code): bolt missing") }
            if f.state == .underTorqued { reasons.append("\(f.code): below torque spec") }
            if f.state == .missingCotterPin && !f.recordMismatch { reasons.append("\(f.code): cotter pin missing") }
            if !f.checklistSignedOff { reasons.append("\(f.code): checklist item open") }
        }
        let unseen = fused.filter { $0.verification != .vision }
        if !unseen.isEmpty { reasons.append("\(unseen.count) fastener(s) not visually verified") }
        let mismatches = fused.filter(\.recordMismatch).count
        let status: String
        if fused.contains(where: { $0.state >= .missingBolt }) || mismatches > 0 {
            status = "LOCKED — DO NOT DISPATCH"
        } else if fused.contains(where: { $0.state == .underTorqued || $0.state == .missingCotterPin }) {
            status = "LOCKED — REWORK REQUIRED"
        } else if !unseen.isEmpty || fused.contains(where: { !$0.checklistSignedOff }) {
            status = "LOCKED — AWAITING VISUAL VERIFICATION"
        } else {
            status = "RULES PASS — AWAITING INSPECTOR SIGNATURE"
        }
        return InterlockDecision(locked: !status.hasPrefix("RULES PASS"), status: status, reasons: reasons,
                                 verifiedCount: fused.filter { $0.state == .verifiedNominal && $0.verification == .vision }.count,
                                 total: fused.count, mismatchCount: mismatches)
    }
}
