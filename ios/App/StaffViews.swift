import KolmanCore
import SwiftUI

/* Staff screens. They are drawn from what the server says this role may see and do. */

private let sections = ["leads", "enquiries", "customers", "tasks", "tickets", "quotations", "orders", "products", "sourcing_requests", "purchase_orders", "suppliers", "campaigns", "calendar_entries"]
struct WorkView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links; @State private var unread = 0; @State private var a = Action()
    var body: some View {
        Loading(load: { let d = try await k.dashboard(); let r = try await k.resources(); unread = try await k.notices().unread; return (board: d, resources: r) }) { x, reload in
            Display("Hello, \(k.user?.name.components(separatedBy: " ").first ?? "")"); Text(k.user?.roleName ?? "").foregroundStyle(Color.inkSoft); if let e = a.error { Note(e, bad: true) }
            if !x.board.approvals.isEmpty { H2("Waiting for your approval"); ForEach(x.board.approvals, id: \.self) { p in Item(title: p.title, detail: p.label) { links.open(p.link, customer: false) } } }
            if let f = x.board.followUps, !f.isEmpty { H2("Follow up today"); ForEach(f) { l in Item(title: l.title, detail: "\(l.reference), due \(Show.day(l.nextFollowUpOn))") { links.go(.record("leads", l.id)) } } }
            H2("Your tasks"); if x.board.work.isEmpty { Text("No open tasks.").foregroundStyle(Color.inkSoft) }
            ForEach(x.board.work) { t in HStack { Item(title: t.title, detail: t.dueOn == nil ? "" : "Due \(Show.day(t.dueOn))") { links.go(.record("tasks", t.id)) }; Button("Done") { a.run { try await k.update("tasks", t.id, ["status": .string("done")]); await reload() } }.frame(minWidth: 44, minHeight: 44).accessibilityLabel("Mark \(t.title) as done") } }
            if !x.board.cards.isEmpty { H2("At a glance"); ForEach(x.board.cards, id: \.self) { c in Item(title: c.label, side: "\(c.value)") { links.open(c.link, customer: false) } } }
            H2("Records"); ForEach(sections.filter { x.resources[$0] != nil }, id: \.self) { key in Item(title: x.resources[key]?.label ?? key) { links.go(.records(key, [:])) } }
        }.modifier(AccountBar(title: "Work", unread: unread))
    }
}
struct RecordsView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links; let key: String, filter: [String: String]; @State private var search = ""; @State private var pages = 1
    var body: some View {
        Loading(load: { () -> (info: ResourceInfo, rows: [Record], total: Int) in
            guard let info = try await k.resources()[key] else { throw APIError(403, "Your role cannot see these records.") }
            var rows: [Record] = [], total = 0; for p in 1...pages { let r = try await k.records(key, search: search, filter: filter, page: p); rows += r.rows; total = r.total }; return (info, rows, total)
        }) { d, reload in
            if d.info.searchable { HStack(alignment: .bottom) { Field("Search", $search); Button("Find") { pages = 1; Task { await reload() } }.buttonStyle(.outline).frame(width: 90) } }
            if d.rows.isEmpty { Empty(title: "Nothing here", text: search.isEmpty && filter.isEmpty ? "There are no records yet." : "No record matches.") }
            ForEach(d.rows) { r in Item(title: r.text(d.info.title) ?? "", detail: detail(r, d.info.title), side: r.text("total").flatMap(Double.init).flatMap { t in r.text("currency").map { Show.money(t, $0) } } ?? "", status: r.text("stage_id_label") ?? r.text("status") ?? r.text("verification")) { links.go(.record(key, r.id)) } }
            if d.rows.count < d.total { Button("Show more") { pages += 1; Task { await reload() } }.buttonStyle(.outline) }
        }.navigationTitle(Show.words(key)).navigationBarTitleDisplayMode(.inline)
    }
    private func detail(_ r: Record, _ title: String) -> String { var seen: [String] = []; for f in ["reference", "name", "title", "customer_id_label", "supplier_id_label", "contact_name", "owner_id_label", "assignee_id_label"] { if f != title, let t = r.text(f), !seen.contains(t) { seen.append(t) } }; return seen.prefix(2).joined(separator: ", ") }
}
struct RecordView: View {
    @Environment(Kolman.self) private var k; @Environment(\.openURL) private var openURL; let key: String, id: Int; @State private var a = Action(); @State private var asking: RecordAction?; @State private var lost: String?; @State private var why = ""
    private struct Open { let info: ResourceInfo, row: Record, notes: [Record], talk: [Record], stages: [Record] }
    private func load() async throws -> Open {
        guard let info = try await k.resources()[key] else { throw APIError(403, "Your role cannot see this record.") }
        return try await Open(info: info, row: k.record(key, id), notes: info.notes ? k.notes(key, id) : [], talk: key == "tickets" ? k.conversation(id) : [], stages: key == "leads" ? k.records("pipeline_stages", filter: ["is_active": "true"]).rows : [])
    }
    var body: some View {
        Loading(load: load) { o, reload in
            Group { Display(o.row.text(o.info.title) ?? ""); if let s = o.row.text("stage_id_label") ?? o.row.text("status") ?? o.row.text("verification") { Chip(s) }; if let e = a.error { Note(e, bad: true) } }
            contact(o.row); steps(o, reload); Facts(facts(o))
            if key == "tickets" { H2("Conversation"); ForEach(o.talk) { t in Bubble(text: t.text("body") ?? "", by: "\(t.text("user_id_label") ?? "Customer"), \(Show.time(t.text("created_at")))\(t.text("is_internal") == "true" ? ". Internal note" : "")", mine: t.text("user_id") == mine, isInternal: t.text("is_internal") == "true") }; if k.user?.can("support.write") == true, o.row.text("status") != "closed" { Write(label: "Reply to customer", first: "Send reply", second: "Save as internal note", action: a) { t, quiet in try await k.answer(id, t, isInternal: quiet); await reload() } } }
            if o.info.notes { H2("Notes"); ForEach(o.notes) { n in Bubble(text: n.text("body") ?? "", by: "\(n.text("user_id_label") ?? "Unknown"), \(Show.time(n.text("created_at")))") }; Write(label: "Add a note", first: "Save note", second: nil, action: a) { t, _ in try await k.addNote(key, id, t); await reload() } }
            Color.clear.frame(height: 0)
                .sheet(item: $asking) { s in ActionSheet(step: s) { v in a.run { try await k.act(key, id, s.name, v); await reload() } } }
                .alert("Why was this lead lost?", isPresented: Binding(get: { lost != nil }, set: { if !$0 { lost = nil } }), presenting: lost) { s in TextField("Reason", text: $why); Button("Mark as lost") { a.run { try await k.update(key, id, ["stage_id": .number(Double(s) ?? 0), "lost_reason": .string(why)]); await reload() } }; Button("Cancel", role: .cancel) {} }
        }.navigationTitle("Record").navigationBarTitleDisplayMode(.inline)
    }
    private var mine: String? { k.user.map { String($0.id) } }
    @ViewBuilder private func contact(_ r: Record) -> some View {
        HStack {
            if let p = r.text("phone"), let u = URL(string: "tel:\(p.filter { "+0123456789".contains($0) })") { Button("Call") { openURL(u) }.buttonStyle(.outline) }
            if let e = r.text("email"), let u = URL(string: "mailto:\(e.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? "")") { Button("Email") { openURL(u) }.buttonStyle(.outline) }
        }
    }
    @ViewBuilder private func steps(_ o: Open, _ reload: @escaping () async -> Void) -> some View {
        if !o.stages.isEmpty, o.info.edit {
            Choice("Stage", Binding(get: { o.row.text("stage_id") ?? "" }, set: { s in guard !s.isEmpty, s != o.row.text("stage_id") else { return }; if o.stages.first(where: { $0.text("id") == s })?.text("kind") == "lost" { why = ""; lost = s } else { a.run { try await k.update(key, id, ["stage_id": .number(Double(s) ?? 0)]); await reload() } } }), pairs: o.stages.map { ($0.text("id") ?? "", $0.text("name") ?? "") })
        }
        if o.info.edit, o.row.text("_locked") == nil, let me = k.user?.id, let holder = ["owner_id", "assignee_id"].first(where: { h in o.info.fields.contains { $0.name == h && $0.readonly != true } }), o.row.text(holder) != mine { Button("Assign to me") { a.run { try await k.update(key, id, [holder: .number(Double(me))]); await reload() } }.buttonStyle(.outline).disabled(a.busy) }
        ForEach(k.actions(o.row)) { s in Button(s.label) { asking = s }.buttonStyle(.outline).disabled(a.busy) }
    }
    private func facts(_ o: Open) -> [(String, String?)] {
        let hidden: Set = ["id", "updated_at", "created_at", "stage_id", "status", o.info.title]
        return o.info.fields.filter { !hidden.contains($0.name) && $0.type != "json" }.map { f in (Show.label(f.name), value(o.row, f)) } + [("Created", Show.time(o.row.text("created_at")))]
    }
    private func value(_ r: Record, _ f: FieldInfo) -> String? {
        if let l = r.text(f.name + "_label") { return l }; guard f.ref == nil, let v = r.text(f.name) else { return nil }
        switch f.type { case "date": return Show.day(v); case "datetime": return Show.time(v); case "bool": return v == "true" ? "Yes" : "No"; case "enum": return Show.words(v); case "number", "numeric": return Double(v).map(Show.number) ?? v; default: return v }
    }
}
private struct Write: View { let label: String, first: String, second: String?, action: Action, save: @MainActor (String, Bool) async throws -> Void; @State private var text = ""; private func run(_ quiet: Bool) { let t = text.trimmingCharacters(in: .whitespacesAndNewlines); if !t.isEmpty { action.run { try await save(t, quiet); text = "" } } }; var body: some View { VStack(spacing: 10) { Field(label, $text, lines: 3); Button(first) { run(false) }.buttonStyle(.main); if let second { Button(second) { run(true) }.buttonStyle(.outline) } }.disabled(action.busy) } }
private struct ActionSheet: View {
    @Environment(\.dismiss) private var dismiss; let step: RecordAction, run: ([String: String]) -> Void; @State private var values: [String: String] = [:]; @State private var wrong = false
    private func missing(_ f: ActionField) -> Bool { f.required == true && (values[f.name] ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
    private func bind(_ n: String) -> Binding<String> { Binding(get: { values[n] ?? "" }, set: { values[n] = $0 }) }
    var body: some View { NavigationStack { FormPage(title: step.label) { if let c = step.confirm { Text(c) }; ForEach(step.fields, id: \.self) { f in if let o = f.options { Choice(f.label, bind(f.name), pairs: o.map { ($0, Show.words($0)) }) } else { Field(f.label, bind(f.name), error: wrong && missing(f) ? "This field is required." : nil, hint: f.type == "date" ? "YYYY-MM-DD" : nil, lines: f.type == "longtext" ? 3 : 1) } }; Button(step.label) { if step.fields.contains(where: missing) { wrong = true } else { run(values.filter { !$0.value.isEmpty }); dismiss() } }.buttonStyle(.main); Button("Cancel") { dismiss() }.buttonStyle(.outline) } }.presentationDetents(step.fields.isEmpty ? [.medium] : [.large]) }
}
