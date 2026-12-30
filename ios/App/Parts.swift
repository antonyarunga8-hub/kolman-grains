import KolmanCore
import QuickLook
import SwiftUI

/* The website's tokens. orangeInk is the shade that is readable as text on white. */
extension Color {
    init(hex: UInt32) { self.init(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255) }
    static let brand = Color(hex: 0x1A5C2B), brandDeep = Color(hex: 0x134520), tintWash = Color(hex: 0xE6EEE7), brandOrange = Color(hex: 0xE87722), orangeInk = Color(hex: 0xA84B08), ink = Color(hex: 0x0D1B0F), inkSoft = Color(hex: 0x3C483E), line = Color(hex: 0xDCE1DC), paper = Color(hex: 0xF5F5F5), bad = Color(hex: 0xB3261E)
}
/* Inter grows with the reader's text size setting. */
extension Font {
    static let kgDisplay = Font.custom("Inter-ExtraBold", size: 30, relativeTo: .largeTitle), kgHeading = Font.custom("Inter-ExtraBold", size: 20, relativeTo: .title3), kgTitle = Font.custom("Inter-SemiBold", size: 16, relativeTo: .headline), kgBody = Font.custom("Inter-Regular", size: 16, relativeTo: .body), kgSmall = Font.custom("Inter-Regular", size: 13, relativeTo: .footnote), kgTag = Font.custom("Inter-SemiBold", size: 12, relativeTo: .caption)
}

/* ── State ─────────────────────────────────────────────────────────────── */
/// Loads one screen's data and reloads it each time the screen appears. Old data stays visible meanwhile.
struct Loading<T, Content: View>: View {
    let load: @MainActor () async throws -> T
    @ViewBuilder let content: (T, _ reload: @escaping () async -> Void) -> Content
    @State private var value: T?
    @State private var error: APIError?
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if let error, value == nil || !error.offline { Empty(title: error.offline ? "No connection" : "This did not load", text: error.message, button: "Try again") { Task { await reload() } } }
                else if let value { content(value, reload) } else { ProgressView().frame(maxWidth: .infinity).padding(.top, 80).accessibilityLabel("Loading") }
            }.frame(maxWidth: .infinity, alignment: .leading).padding(20)
        }.scrollDismissesKeyboard(.interactively).refreshable { await reload() }.task { await reload() }.foregroundStyle(Color.ink)
    }
    private func reload() async { do { value = try await load(); error = nil } catch is CancellationError {} catch { self.error = error as? APIError ?? APIError(500, "Something went wrong. Please try again.") } }
}
/// One thing the person asked for. It cannot be started twice.
@MainActor @Observable final class Action {
    var busy = false, error: String?, fields: [String: String] = [:]
    func run(_ work: @escaping @MainActor () async throws -> Void) {
        guard !busy else { return }; busy = true; error = nil; fields = [:]
        Task { defer { busy = false }; do { try await work() } catch is CancellationError {} catch let e as APIError { error = e.message; fields = e.fields } catch { self.error = "This file could not be read or saved." } }
    }
}

/* ── Layout ────────────────────────────────────────────────────────────── */
struct Empty: View { let title: String, text: String; var button: String?; var action: () -> Void = {}; var body: some View { VStack(alignment: .leading, spacing: 10) { H2(title); Text(text).foregroundStyle(Color.inkSoft); if let button { Button(button, action: action).buttonStyle(.main) } }.padding(.vertical, 32) } }
struct H2: View { let text: String; init(_ t: String) { text = t }; var body: some View { Text(text).font(.kgHeading).padding(.top, 10).accessibilityAddTraits(.isHeader) } }
struct Display: View { let text: String; init(_ t: String) { text = t }; var body: some View { Text(text).font(.kgDisplay).accessibilityAddTraits(.isHeader).fixedSize(horizontal: false, vertical: true) } }
struct Note: View { let text: String; var isBad = false; init(_ t: String, bad: Bool = false) { text = t; isBad = bad }; var body: some View { Text(text).font(.kgBody).foregroundStyle(isBad ? Color.bad : .brandDeep).frame(maxWidth: .infinity, alignment: .leading).padding(14).background(isBad ? Color(hex: 0xFBEAE9) : .tintWash, in: .rect(cornerRadius: 6)) } }
struct SavedNote<T>: View { let copy: Loaded<T>; var body: some View { if copy.stale { Note("No connection. This copy was saved \(copy.savedAt.formatted(date: .abbreviated, time: .shortened)).") } } }
struct Chip: View { let status: String; init(_ s: String) { status = s }; var body: some View { Text(Show.words(status)).font(.kgTag).foregroundStyle(Color.brandDeep).padding(.horizontal, 8).padding(.vertical, 3).background(Color.tintWash, in: .rect(cornerRadius: 4)) } }
struct Item: View {
    let title: String; var detail = "", side = "", status: String?; var action: (() -> Void)?
    var body: some View {
        VStack(spacing: 0) {
            if let action { Button(action: action) { row }.buttonStyle(.plain) } else { row }
            Divider().overlay(Color.line)
        }.accessibilityElement(children: .combine)
    }
    private var row: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 4) { Text(title).font(.kgTitle); if !detail.isEmpty { Text(detail).font(.kgSmall).foregroundStyle(Color.inkSoft) }; if let status { Chip(status) } }.frame(maxWidth: .infinity, alignment: .leading)
            if !side.isEmpty { Text(side).font(.kgTag) }
            if action != nil { Image(systemName: "chevron.right").font(.kgSmall).foregroundStyle(Color.orangeInk).accessibilityHidden(true) }
        }.frame(minHeight: 56).padding(.vertical, 6).contentShape(.rect)
    }
}
struct Facts: View {
    let rows: [(String, String?)]; init(_ r: [(String, String?)]) { rows = r.filter { !($0.1 ?? "").isEmpty } }
    var body: some View { VStack(spacing: 0) { ForEach(Array(rows.enumerated()), id: \.offset) { _, r in HStack(alignment: .top, spacing: 14) { Text(r.0).foregroundStyle(Color.inkSoft).frame(maxWidth: .infinity, alignment: .leading); Text(r.1 ?? "").frame(maxWidth: .infinity, alignment: .leading) }.padding(.vertical, 9).accessibilityElement(children: .combine); Divider().overlay(Color.line) } } }
}
struct Bubble: View { let text: String, by: String; var mine = false, isInternal = false; var body: some View { VStack(alignment: .leading, spacing: 6) { Text(text); Text(by).font(.kgSmall).foregroundStyle(Color.inkSoft) }.frame(maxWidth: .infinity, alignment: .leading).padding(14).background(isInternal ? Color(hex: 0xFDEFE3) : mine ? .tintWash : .paper, in: .rect(cornerRadius: 6)).padding(mine ? .leading : .trailing, 32) } }

/* ── Controls ──────────────────────────────────────────────────────────── */
struct Solid: ButtonStyle {
    enum Kind { case main, accent, outline }; let kind: Kind; @Environment(\.isEnabled) private var enabled
    func makeBody(configuration c: Configuration) -> some View {
        c.label.font(.kgTitle).frame(maxWidth: .infinity, minHeight: 50).padding(.horizontal, 14).foregroundStyle(kind == .main ? Color.white : kind == .accent ? .ink : .brand)
            .background(kind == .main ? Color.brand : kind == .accent ? .brandOrange : .white, in: .rect(cornerRadius: 6)).overlay { if kind == .outline { RoundedRectangle(cornerRadius: 6).stroke(Color.brand) } }.opacity(c.isPressed ? 0.8 : enabled ? 1 : 0.5)
    }
}
extension ButtonStyle where Self == Solid { static var main: Solid { Solid(kind: .main) }; static var accent: Solid { Solid(kind: .accent) }; static var outline: Solid { Solid(kind: .outline) } }
struct Submit: View { let title: String, action: Action, run: () -> Void; init(_ t: String, _ a: Action, run: @escaping () -> Void) { title = t; action = a; self.run = run }; var body: some View { VStack(alignment: .leading, spacing: 10) { if let e = action.error { Note(e, bad: true) }; Button(action.busy ? "Please wait" : title, action: run).buttonStyle(.main).disabled(action.busy) } } }
struct Field: View {
    let label: String; @Binding var value: String; var error: String?, hint: String?, keyboard = UIKeyboardType.default, content: UITextContentType?, secret = false, lines = 1
    init(_ label: String, _ value: Binding<String>, error: String? = nil, hint: String? = nil, keyboard: UIKeyboardType = .default, content: UITextContentType? = nil, secret: Bool = false, lines: Int = 1) { self.label = label; _value = value; self.error = error; self.hint = hint; self.keyboard = keyboard; self.content = content; self.secret = secret; self.lines = lines }
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.kgTitle).accessibilityHidden(true)
            Group { if secret { SecureField("", text: $value) } else if lines > 1 { TextField("", text: $value, axis: .vertical).lineLimit(lines...12) } else { TextField("", text: $value) } }
                .accessibilityLabel(label).accessibilityHint(error ?? hint ?? "").keyboardType(keyboard).textContentType(content).textInputAutocapitalization(keyboard == .emailAddress ? .never : .sentences).autocorrectionDisabled(keyboard == .emailAddress)
                .padding(12).frame(minHeight: 48).overlay { RoundedRectangle(cornerRadius: 6).stroke(error == nil ? Color(hex: 0x6C776E) : .bad) }
            if let t = error ?? hint { Text(t).font(.kgSmall).foregroundStyle(error == nil ? Color.inkSoft : .bad) }
        }
    }
}
struct Choice: View {
    let label: String; @Binding var value: String; let options: [(String, String)]
    init(_ label: String, _ value: Binding<String>, _ options: [String]) { self.label = label; _value = value; self.options = options.map { ($0, $0) } }
    init(_ label: String, _ value: Binding<String>, pairs: [(String, String)]) { self.label = label; _value = value; options = pairs }
    var body: some View { VStack(alignment: .leading, spacing: 6) { Text(label).font(.kgTitle).accessibilityHidden(true); Picker(label, selection: $value) { Text("Choose one").tag(""); ForEach(options, id: \.0) { Text($0.1).tag($0.0) } }.pickerStyle(.menu).labelsHidden().accessibilityLabel(label).frame(maxWidth: .infinity, minHeight: 48, alignment: .leading).overlay { RoundedRectangle(cornerRadius: 6).stroke(Color(hex: 0x6C776E)) } } }
}
struct FormPage<Content: View>: View { let title: String; @ViewBuilder let content: () -> Content; var body: some View { ScrollView { VStack(alignment: .leading, spacing: 14, content: content).padding(20) }.scrollDismissesKeyboard(.interactively).foregroundStyle(Color.ink).navigationTitle(title).navigationBarTitleDisplayMode(.inline) } }

/* ── Pictures and files ────────────────────────────────────────────────── */
struct Photo: View {
    @Environment(Kolman.self) private var k; let picture: Picture?
    private var url: URL? { picture.flatMap { URL(string: $0.url, relativeTo: k.server) } }
    var body: some View {
        Color.tintWash.aspectRatio(1.6, contentMode: .fit).overlay { AsyncImage(url: url) { $0.resizable().scaledToFill() } placeholder: { Image(systemName: "leaf").foregroundStyle(Color.brand) } }.clipShape(.rect(cornerRadius: 6))
            .accessibilityElement(children: .ignore).accessibilityLabel(picture?.alt ?? "").accessibilityHidden((picture?.alt ?? "").isEmpty)
    }
}
/// Opened documents go to a protected temporary folder that is emptied at the next start.
enum Files {
    static let folder = URL.temporaryDirectory.appending(path: "opened")
    static func keep(_ name: String, _ data: Data) throws -> URL {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let url = folder.appending(path: name.replacingOccurrences(of: #"[^\w. -]"#, with: "_", options: .regularExpression)); try data.write(to: url, options: [.atomic, .completeFileProtection]); return url
    }
}
