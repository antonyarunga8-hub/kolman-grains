import KolmanCore
import SwiftUI

/* Screens anyone can use. */

struct HomeView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links
    var body: some View {
        Loading(load: { (ranges: try await k.ranges(), guides: try await k.guides()) }) { d, _ in
            HStack(spacing: 10) { Text("KG").font(.kgHeading).foregroundStyle(.white).padding(10).background(Color.brand, in: .rect(cornerRadius: 6)); VStack(alignment: .leading, spacing: 0) { Text("KOLMAN").font(.kgTag); Text("GRAINS").font(.kgTag).foregroundStyle(Color.orangeInk) } }.accessibilityElement(children: .ignore).accessibilityLabel("Kolman Grains")
            SavedNote(copy: d.ranges); if !k.outbox.isEmpty { OutboxView() }
            Display("Good grain, months after harvest"); Text("Drying, testing, storage and monitoring, matched to your crop and your site.").foregroundStyle(Color.inkSoft)
            Button("Send an enquiry") { links.go(.enquiry(interest: "", subject: "", about: "")) }.buttonStyle(.accent)
            H2("What do you need to do?"); ForEach(d.ranges.value) { RangeCard(range: $0) }
            H2("Grain guides"); ForEach(d.guides.value.prefix(3)) { g in Item(title: g.title, detail: g.label ?? "") { links.go(.guide(g.slug)) } }
            Button("All guides") { links.tab = .guides }
        }.toolbar(.hidden, for: .navigationBar)
    }
}
struct RangeCard: View { @Environment(Links.self) private var links; let range: ProductRange; var body: some View { Button { links.go(.range(range.slug)) } label: { VStack(alignment: .leading, spacing: 8) { Photo(picture: range.image).accessibilityHidden(true); Text(range.interest).font(.kgHeading); Text(range.summary).foregroundStyle(Color.inkSoft).multilineTextAlignment(.leading) } }.buttonStyle(.plain) } }
struct OutboxView: View {
    @Environment(Kolman.self) private var k; @State private var a = Action()
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(k.outbox.count == 1 ? "1 enquiry is waiting to be sent" : "\(k.outbox.count) enquiries are waiting to be sent").font(.kgTitle); Text("It goes when this phone has a connection and the app is open.").foregroundStyle(Color.inkSoft)
            if let e = a.error { Note(e, bad: true) }
            ForEach(k.outbox) { d in HStack { Text(d.message).lineLimit(1).font(.kgSmall); Spacer(); Button("Delete", role: .destructive) { k.discard(d.id) }.frame(minHeight: 44) } }
            Button(a.busy ? "Sending" : "Send now") { a.run { if await !k.flush() { throw APIError(0, "Not sent yet. Check your connection. If you are online, check the email address and write it again.") } } }.buttonStyle(.outline).disabled(a.busy)
        }.padding(16).overlay { RoundedRectangle(cornerRadius: 6).stroke(Color.line) }
    }
}
struct ProductsView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links
    var body: some View {
        Loading(load: { (ranges: try await k.ranges(), products: try await k.products()) }) { d, _ in
            SavedNote(copy: d.ranges)
            if !d.products.value.isEmpty { H2("Available now"); ForEach(d.products.value) { p in Item(title: p.name, detail: [p.category, p.summary].compactMap { $0 }.joined(separator: ". "), side: p.price.map { Show.money($0, p.currency ?? "") } ?? "") { links.go(.product(p.slug)) } }; H2("Our ranges") }
            ForEach(d.ranges.value) { RangeCard(range: $0) }
        }.navigationTitle("Products").navigationBarTitleDisplayMode(.inline)
    }
}
struct RangeView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links; let slug: String
    var body: some View {
        Loading(load: { try await k.ranges().map { l -> ProductRange in guard let r = l.first(where: { $0.slug == slug }) else { throw APIError(404, "This range is no longer listed.") }; return r } }) { d, _ in
            SavedNote(copy: d); Display(d.value.title); Text(d.value.summary).foregroundStyle(Color.inkSoft)
            ForEach(d.value.items) { x in
                if x.image != nil { Photo(picture: x.image); if let c = x.caption { Text(c).font(.kgSmall).foregroundStyle(Color.inkSoft) } }
                H2(x.name); Text(x.summary); Facts(x.facts.map { ($0.name, $0.value) })
                Button("Ask about this") { links.go(.enquiry(interest: d.value.interest, subject: "Request a quote", about: x.name)) }.buttonStyle(.outline).accessibilityLabel("Ask about \(x.name)")
            }
        }.navigationTitle("Products").navigationBarTitleDisplayMode(.inline)
    }
}
struct ProductView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links; @Environment(\.openURL) private var openURL; let slug: String
    var body: some View {
        Loading(load: { try await k.products().map { l -> Product in guard let p = l.first(where: { $0.slug == slug }) else { throw APIError(404, "This product is no longer listed.") }; return p } }) { d, _ in
            let p = d.value; let pictures = p.files.filter { $0.mime.hasPrefix("image/") }; let papers = p.files.filter { !$0.mime.hasPrefix("image/") }
            SavedNote(copy: d); ForEach(pictures) { AsyncImage(url: URL(string: $0.url, relativeTo: k.server)) { $0.resizable().scaledToFit() } placeholder: { Color.tintWash.frame(height: 200) }.accessibilityLabel($0.alt ?? p.name) }
            Display(p.name); if let s = p.summary { Text(s).foregroundStyle(Color.inkSoft) }; if let x = p.price { H2(Show.money(x, p.currency ?? "")) }
            Button("Request a quote") { links.go(.enquiry(interest: p.category, subject: "Request a quote", about: p.name)) }.buttonStyle(.accent)
            Group { if let t = p.description { Text(t) }; Facts([("Availability", p.availability.map(Show.words)), ("Lead time", p.leadTime), ("Warranty", p.warranty), ("Made in", p.countryOfOrigin)]) }
            if !p.specifications.isEmpty { H2("Specifications"); Facts(p.specifications.map { ($0.name, [$0.value, $0.unit].compactMap { $0 }.joined(separator: " ")) }) }
            if !papers.isEmpty { H2("Documents"); ForEach(papers) { f in Item(title: f.name) { if let u = URL(string: f.url, relativeTo: k.server) { openURL(u.absoluteURL) } } } }
        }.navigationTitle("Product").navigationBarTitleDisplayMode(.inline)
    }
}
struct GuidesView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links; @State private var topic = ""; @State private var a = Action(); @State private var saved = 0
    private func topicOf(_ g: Guide) -> String? { let p = (g.label ?? "").components(separatedBy: " · "); return p.count > 1 ? p[1] : nil }
    var body: some View {
        Loading(load: { try await k.guides() }) { d, _ in
            SavedNote(copy: d); Picker("Topic", selection: $topic) { Text("All topics").tag(""); ForEach(Array(Set(d.value.compactMap(topicOf))).sorted(), id: \.self) { Text($0).tag($0) } }.pickerStyle(.menu).frame(minHeight: 44)
            ForEach(d.value.filter { topic.isEmpty || topicOf($0) == topic }) { g in Item(title: g.title, detail: "\(g.label ?? "")\n\(g.summary)") { links.go(.guide(g.slug)) } }
            if let e = a.error { Note(e, bad: true) }; if saved > 0 { Note("\(saved) guides saved for reading offline.") }
            Button(a.busy ? "Saving" : "Save all for offline") { a.run { saved = try await k.saveGuides() } }.buttonStyle(.outline).disabled(a.busy)
        }.navigationTitle("Guides").navigationBarTitleDisplayMode(.inline)
    }
}
struct GuideView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links; @Environment(\.openURL) private var openURL; let slug: String
    var body: some View {
        Loading(load: { try await k.guide(slug) }) { d, _ in
            let g = d.value; let blocks = numbered(g.blocks ?? [])
            SavedNote(copy: d); Text(g.label ?? "").font(.kgTag).foregroundStyle(Color.orangeInk); Display(g.title); Text(g.summary).foregroundStyle(Color.inkSoft); if g.image != nil { Photo(picture: g.image) }
            ForEach(Array(blocks.enumerated()), id: \.offset) { _, x in BlockView(block: x.0, number: x.1) }
            if let s = g.sources, !s.isEmpty { H2("Sources"); ForEach(s, id: \.self) { x in Item(title: x.title, action: x.url.flatMap(URL.init(string:)).map { u in { openURL(u) } }) } }
            Button("Ask a technical question") { links.go(.enquiry(interest: "", subject: "Technical advice", about: g.title)) }.buttonStyle(.accent)
        }.navigationTitle("Guide").navigationBarTitleDisplayMode(.inline)
    }
    private func numbered(_ b: [Block]) -> [(Block, Int)] { var n = 0; return b.map { n = $0.type == "step" ? n + 1 : 0; return ($0, n) } }
}
private struct BlockView: View {
    let block: Block, number: Int
    var body: some View {
        let t = block.text ?? ""
        switch block.type {
        case "heading": H2(t)
        case "subheading": Text(t).font(.kgTitle).accessibilityAddTraits(.isHeader)
        case "note": Note(t)
        case "caption": Text(t).font(.kgSmall).foregroundStyle(Color.inkSoft)
        case "step", "item": HStack(alignment: .firstTextBaseline, spacing: 12) { Text(block.type == "step" ? "\(number)" : "•").font(.kgTitle).foregroundStyle(Color.orangeInk); Text(t) }.accessibilityElement(children: .combine)
        case "table": table
        default: Text(t)
        }
    }
    /* A wide table is unreadable on a phone, so each row becomes a small list. */
    @ViewBuilder private var table: some View {
        let rows = block.rows ?? []; let head = block.header == true ? rows.first : nil
        ForEach(Array((head == nil ? rows : Array(rows.dropFirst())).enumerated()), id: \.offset) { _, r in
            VStack(alignment: .leading, spacing: 6) { if let head { Text(r.first ?? "").font(.kgTitle); Facts(zip(head.dropFirst(), r.dropFirst()).map { ($0, $1) }) } else { Text(r.joined(separator: ": ")) } }.frame(maxWidth: .infinity, alignment: .leading).padding(16).overlay { RoundedRectangle(cornerRadius: 6).stroke(Color.line) }
        }
    }
}
struct EnquiryView: View {
    @Environment(Kolman.self) private var k; @Environment(\.dismiss) private var dismiss; let interest: String, subject: String, about: String
    @State private var d = EnquiryDraft(); @State private var a = Action(); @State private var sent: Sent?; @State private var ready = false
    var body: some View {
        FormPage(title: "Send an enquiry") {
            switch sent {
            case .delivered(let ref)?: Empty(title: "Enquiry received", text: "Your reference is \(ref). We will answer by email.", button: "Done") { dismiss() }
            case .queued?: Empty(title: "Saved on this phone", text: "There is no connection to Kolman Grains right now. Your enquiry is stored safely and goes when there is one.", button: "Done") { dismiss() }
            case nil:
                Text("Tell us your crop, how much you handle and what the site is like. The more we know, the better our answer.").foregroundStyle(Color.inkSoft)
                Group { Choice("What is this about?", $d.subject, Lists.subjects); Choice("Which range?", $d.interest, Lists.interests); Field("Message", $d.message, error: a.fields["message"], lines: 5) }
                Group { Field("Name", $d.name, error: a.fields["name"], content: .name); Field("Email", $d.email, error: a.fields["email"], keyboard: .emailAddress, content: .emailAddress); Field("Phone (optional)", $d.phone, error: a.fields["phone"], keyboard: .phonePad, content: .telephoneNumber) }
                Group { Choice("You are a (optional)", $d.organisationType, Lists.organisations); Field("Country (optional)", $d.country, content: .countryName) }
                Text("We use these details to answer your enquiry.").font(.kgSmall).foregroundStyle(Color.inkSoft)
                Submit("Send enquiry", a) { a.run { let wrong = d.problems; if !wrong.isEmpty { throw APIError(422, "Please check the highlighted fields.", fields: wrong) }; sent = try await k.send(d) } }
            }
        }.onAppear { if !ready { ready = true; d.name = k.user?.name ?? ""; d.email = k.user?.email ?? ""; d.subject = subject; d.interest = Lists.interests.contains(interest) ? interest : ""; d.message = about.isEmpty ? "" : "About: \(about)\n\n" } }
    }
}
